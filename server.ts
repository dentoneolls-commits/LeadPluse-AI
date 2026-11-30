import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dns from 'node:dns/promises';
import net from 'node:net';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe80:')) return true;
    if (lower.startsWith('::ffff:')) {
      const mapped = lower.slice(7);
      if (net.isIPv4(mapped)) return isPrivateOrReservedIp(mapped);
    }
  }
  return false;
}

async function safeFetchWebsiteSnippet(rawInput: string): Promise<{ url: string; title: string; description: string; snippet: string } | null> {
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.includes(' ') || trimmed.length > 250) {
    return null;
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    if (!/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(candidate)) {
      return null;
    }
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    net.isIP(hostname)
  ) {
    if (net.isIP(hostname) && !isPrivateOrReservedIp(hostname)) {
      // public IP literal still discouraged, skip fetch
    }
    return null;
  }

  try {
    const records = await dns.lookup(hostname, { all: true });
    if (!records.length || records.some((r) => isPrivateOrReservedIp(r.address))) {
      return null;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const resp = await fetch(parsed.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'LeadPulseAI-Enricher/1.0',
          Accept: 'text/html,application/xhtml+xml',
        },
      });
      if (!resp.ok) return null;
      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('text/html') && !contentType.includes('text/plain')) {
        return null;
      }
      const text = (await resp.text()).slice(0, 120000);
      const titleMatch = text.match(/<title[^>]*>([^<]{1,200})<\/title>/i);
      const descMatch =
        text.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{1,400})["']/i) ||
        text.match(/<meta[^>]+content=["']([^"']{1,400})["'][^>]+name=["']description["']/i);
      const stripped = text
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 2000);

      return {
        url: parsed.toString(),
        title: titleMatch?.[1]?.trim() || '',
        description: descMatch?.[1]?.trim() || '',
        snippet: stripped,
      };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'leadpulse-ai' });
  });

  app.post('/api/leads/find', async (req: Request, res: Response) => {
    try {
      const industry = typeof req.body?.industry === 'string' ? req.body.industry.trim().slice(0, 120) : '';
      const jobTitle = typeof req.body?.jobTitle === 'string' ? req.body.jobTitle.trim().slice(0, 120) : '';
      const location = typeof req.body?.location === 'string' ? req.body.location.trim().slice(0, 120) : 'Global';
      const rawCount = Number(req.body?.count);
      const count = Number.isFinite(rawCount) ? Math.min(Math.max(Math.round(rawCount), 1), 8) : 4;

      if (!industry || !jobTitle) {
        return res.status(400).json({ error: 'Target industry and job title are required.' });
      }

      const ai = getAiClient();
      const prompt = [
        `Generate ${count} realistic, distinct B2B decision-maker prospect profiles for cold outreach research.`,
        `Target Industry/Niche: ${industry}`,
        `Target Job Title/Role: ${jobTitle}`,
        `Location: ${location || 'Global'}`,
        `Requirements:`,
        `- Provide plausible business names, clean domain websites (https://...), realistic contact full names, exact matching role, corporate email pattern (e.g. first.last@domain.com), inferred work email, LinkedIn profile URL (https://www.linkedin.com/in/...), and a sharp 2-sentence Company Pain-Point Summary relevant to that industry and location.`,
        `- Also provide 2 concise buying triggers and 2 services offered so the user has full context.`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                companyName: { type: Type.STRING },
                website: { type: Type.STRING },
                contactName: { type: Type.STRING },
                role: { type: Type.STRING },
                emailPattern: { type: Type.STRING },
                verifiedEmail: { type: Type.STRING },
                linkedinUrl: { type: Type.STRING },
                location: { type: Type.STRING },
                industry: { type: Type.STRING },
                painPointSummary: { type: Type.STRING },
                buyingTriggers: { type: Type.ARRAY, items: { type: Type.STRING } },
                servicesOffered: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'companyName',
                'website',
                'contactName',
                'role',
                'emailPattern',
                'verifiedEmail',
                'linkedinUrl',
                'painPointSummary',
              ],
            },
          },
        },
      });

      const text = (response.text ?? '[]').trim();
      const leads = JSON.parse(text);
      return res.json({ leads });
    } catch (error: unknown) {
      console.error('Lead finder error:', error);
      const message = error instanceof Error ? error.message : 'Failed to generate leads.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/leads/enrich', async (req: Request, res: Response) => {
    try {
      const domainOrText = typeof req.body?.domainOrText === 'string' ? req.body.domainOrText.trim().slice(0, 4000) : '';
      if (!domainOrText) {
        return res.status(400).json({ error: 'Please paste a company domain or LinkedIn summary.' });
      }

      const webContext = await safeFetchWebsiteSnippet(domainOrText);
      const ai = getAiClient();

      const prompt = [
        `You are a senior B2B sales intelligence analyst. Analyze the following company domain or LinkedIn summary and return structured enrichment intelligence.`,
        `User Input: ${domainOrText}`,
        webContext
          ? `Fetched Public Website Metadata:\nURL: ${webContext.url}\nTitle: ${webContext.title}\nMeta Description: ${webContext.description}\nPage Text Snippet: ${webContext.snippet}`
          : `No live HTML could be fetched; infer structured intelligence cleanly from the domain name / LinkedIn text provided.`,
        `Extract:`,
        `- companyName, website (https://...), contactName (if mentioned, or a realistic decision-maker placeholder name), role (primary decision maker), emailPattern (e.g. first.last@domain), verifiedEmail, linkedinUrl`,
        `- buyingTriggers (3 concrete triggers)`,
        `- servicesOffered (3 core services/products)`,
        `- targetAudience (1 crisp sentence)`,
        `- painPointSummary (2 crisp sentences)`,
        `- icebreakers (3 personalized cold outreach opening lines referencing specific aspects of the business)`,
      ].join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              companyName: { type: Type.STRING },
              website: { type: Type.STRING },
              contactName: { type: Type.STRING },
              role: { type: Type.STRING },
              emailPattern: { type: Type.STRING },
              verifiedEmail: { type: Type.STRING },
              linkedinUrl: { type: Type.STRING },
              targetAudience: { type: Type.STRING },
              painPointSummary: { type: Type.STRING },
              buyingTriggers: { type: Type.ARRAY, items: { type: Type.STRING } },
              servicesOffered: { type: Type.ARRAY, items: { type: Type.STRING } },
              icebreakers: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'companyName',
              'website',
              'contactName',
              'role',
              'emailPattern',
              'verifiedEmail',
              'targetAudience',
              'painPointSummary',
              'buyingTriggers',
              'servicesOffered',
              'icebreakers',
            ],
          },
        },
      });

      const enriched = JSON.parse((response.text ?? '{}').trim());
      return res.json({ enriched, fetchedLive: Boolean(webContext) });
    } catch (error: unknown) {
      console.error('Company enricher error:', error);
      const message = error instanceof Error ? error.message : 'Failed to enrich company data.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/pitches/generate', async (req: Request, res: Response) => {
    try {
      const lead = req.body?.lead;
      const offerProfile = req.body?.offerProfile || {};
      const tone = typeof req.body?.tone === 'string' ? req.body.tone : 'Direct';

      if (!lead || typeof lead.companyName !== 'string') {
        return res.status(400).json({ error: 'Valid lead object is required.' });
      }

      const ai = getAiClient();
      const prompt = [
        `Write hyper-personalized multi-channel B2B cold outreach assets.`,
        `Requested Tone: ${tone} (choose style strictly matching: Direct, Friendly, or Case-Study Driven).`,
        ``,
        `TARGET PROSPECT:`,
        `- Company: ${lead.companyName}`,
        `- Website: ${lead.website || 'N/A'}`,
        `- Contact: ${lead.contactName || 'Decision Maker'} (${lead.role || 'Founder'})`,
        `- Pain Point Summary: ${lead.painPointSummary || 'Scaling predictable pipeline and operational efficiency'}`,
        `- Buying Triggers: ${Array.isArray(lead.buyingTriggers) ? lead.buyingTriggers.join('; ') : 'N/A'}`,
        ``,
        `SENDER OFFER PROFILE:`,
        `- Sender Company: ${offerProfile.companyName || 'Our Growth Studio'}`,
        `- What We Sell: ${offerProfile.offerDescription || 'Done-for-you B2B outbound lead generation & appointment setting'}`,
        `- Target Result: ${offerProfile.targetResult || '15+ qualified sales calls in 60 days'}`,
        `- Case Study Proof: ${offerProfile.caseStudyProof || 'Helped a B2B client add $48k in pipeline within 45 days'}`,
        `- Booking Link: ${offerProfile.bookingLink || 'https://cal.com/team/discovery'}`,
        ``,
        `OUTPUT ASSETS REQUIRED:`,
        `1. emailSequence: Array of exactly 3 steps (step: 1, 2, 3). Step 1 is Initial Pitch, Step 2 is Follow-Up 1 (3 days later), Step 3 is Follow-Up 2 (breakup/value nudge). Each with a high-converting short subject line and crisp body (<130 words).`,
        `2. linkedinNote: Connection request note STRICTLY under 280 characters, conversational and personalized.`,
        `3. linkedinDm: Short LinkedIn follow-up DM after connection is accepted (<75 words).`,
        `4. whatsappScript: Direct, value-first WhatsApp / Cold Call Opener Script (<70 words).`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              emailSequence: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    step: { type: Type.INTEGER },
                    label: { type: Type.STRING },
                    subject: { type: Type.STRING },
                    body: { type: Type.STRING },
                  },
                  required: ['step', 'label', 'subject', 'body'],
                },
              },
              linkedinNote: { type: Type.STRING },
              linkedinDm: { type: Type.STRING },
              whatsappScript: { type: Type.STRING },
            },
            required: ['emailSequence', 'linkedinNote', 'linkedinDm', 'whatsappScript'],
          },
        },
      });

      const pitches = JSON.parse((response.text ?? '{}').trim());
      if (typeof pitches.linkedinNote === 'string' && pitches.linkedinNote.length > 295) {
        pitches.linkedinNote = pitches.linkedinNote.slice(0, 292).trimEnd() + '...';
      }

      return res.json({ pitches: { ...pitches, tone } });
    } catch (error: unknown) {
      console.error('Pitch generator error:', error);
      const message = error instanceof Error ? error.message : 'Failed to generate outreach pitches.';
      return res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) return next();
        const patched = result.code.replaceAll(
          'await wsTransport.connect(handlers);',
          'return;'
        );
        res.setHeader('Content-Type', 'application/javascript');
        return res.send(patched);
      } catch (err) {
        return next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LeadPulse AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
