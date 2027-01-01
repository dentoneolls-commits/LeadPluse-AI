import { isSupabaseConfigured, supabase } from '../supabase';
import type {
  EnrichedLead,
  OfferProfile,
  PaymentSubmission,
  SeoSettings,
  UserProfile,
} from '../types';
import { getSavedLocalTrialSession, saveLocalTrialSession } from './trialGuard';

const LEADS_KEY = (uid: string) => `velolead_leads_${uid}`;
const OFFER_KEY = (uid: string) => `velolead_offer_${uid}`;
const PAYMENTS_KEY = (uid: string) => `velolead_payments_${uid}`;
const SEO_KEY = 'velolead_seo_settings_v1';

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `vl_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function loadWorkspaceData(
  uid: string,
  businessName: string,
  authMode: UserProfile['authMode'] = 'supabase'
): Promise<{
  leads: EnrichedLead[];
  offerProfile: OfferProfile;
  payments: PaymentSubmission[];
}> {
  const defaultOffer: OfferProfile = {
    uid,
    companyName: businessName || 'My Growth Team',
    offerDescription: 'Done-for-you B2B client acquisition and conversion optimization',
    targetResult: '15+ qualified sales calls in 60 days',
    caseStudyProof: 'Helped a B2B client add $45k in new pipeline inside 45 days',
    bookingLink: 'https://example.com/book',
    updatedAt: new Date().toISOString(),
  };

  let leads = readJson<EnrichedLead[]>(LEADS_KEY(uid), []);
  let offerProfile = readJson<OfferProfile>(OFFER_KEY(uid), defaultOffer);
  let payments = readJson<PaymentSubmission[]>(PAYMENTS_KEY(uid), []);

  if (authMode !== 'local_trial' && isSupabaseConfigured && supabase) {
    try {
      const [leadsRes, offerRes, paymentsRes] = await Promise.all([
        supabase
          .from('enriched_leads')
          .select('*')
          .eq('uid', uid)
          .order('created_at', { ascending: false }),
        supabase.from('offer_profiles').select('*').eq('uid', uid).maybeSingle(),
        supabase
          .from('payments')
          .select('*')
          .eq('uid', uid)
          .order('created_at', { ascending: false }),
      ]);

      if (!leadsRes.error && Array.isArray(leadsRes.data)) {
        leads = leadsRes.data.map((r: Record<string, unknown>) => ({
          id: String(r.id),
          uid: String(r.uid),
          companyName: String(r.company_name || ''),
          website: String(r.website || ''),
          contactName: String(r.contact_name || ''),
          role: String(r.role || ''),
          emailPattern: String(r.email_pattern || ''),
          verifiedEmail: String(r.verified_email || ''),
          linkedinUrl: String(r.linkedin_url || ''),
          location: r.location ? String(r.location) : undefined,
          industry: r.industry ? String(r.industry) : undefined,
          painPointSummary: String(r.pain_point_summary || ''),
          buyingTriggers: Array.isArray(r.buying_triggers) ? (r.buying_triggers as string[]) : [],
          servicesOffered: Array.isArray(r.services_offered) ? (r.services_offered as string[]) : [],
          targetAudience: r.target_audience ? String(r.target_audience) : '',
          icebreakers: Array.isArray(r.icebreakers) ? (r.icebreakers as string[]) : [],
          status: (r.status as EnrichedLead['status']) || 'New Lead',
          notes: String(r.notes || ''),
          pitches: r.pitches as EnrichedLead['pitches'],
          createdAt: String(r.created_at || new Date().toISOString()),
          updatedAt: String(r.updated_at || new Date().toISOString()),
        }));
        writeJson(LEADS_KEY(uid), leads);
      }

      if (!offerRes.error && offerRes.data) {
        const o = offerRes.data as Record<string, unknown>;
        offerProfile = {
          uid: String(o.uid || uid),
          companyName: String(o.company_name || defaultOffer.companyName),
          offerDescription: String(o.offer_description || defaultOffer.offerDescription),
          targetResult: String(o.target_result || defaultOffer.targetResult),
          caseStudyProof: String(o.case_study_proof || defaultOffer.caseStudyProof),
          bookingLink: String(o.booking_link || defaultOffer.bookingLink),
          updatedAt: String(o.updated_at || defaultOffer.updatedAt),
        };
        writeJson(OFFER_KEY(uid), offerProfile);
      }

      if (!paymentsRes.error && Array.isArray(paymentsRes.data)) {
        payments = paymentsRes.data.map((p: Record<string, unknown>) => ({
          id: String(p.id),
          uid: String(p.uid),
          userEmail: String(p.user_email || ''),
          appName: String(p.app_name || 'VeloLead'),
          provider: 'paypal',
          paypalOrderId: String(p.paypal_order_id || ''),
          payerEmail: String(p.payer_email || ''),
          amount: Number(p.amount ?? 99),
          currency: String(p.currency || 'USD'),
          amountUSD: Number(p.amount_usd ?? 99),
          status: (p.status as PaymentSubmission['status']) || 'completed',
          createdAt: String(p.created_at || new Date().toISOString()),
        }));
        writeJson(PAYMENTS_KEY(uid), payments);
      }
    } catch {
      // Fall back silently to local storage when Supabase tables aren't provisioned yet
    }
  }

  return { leads, offerProfile, payments };
}

export async function updateProfileCreditsOrStatus(
  profile: UserProfile,
  patch: Partial<UserProfile>
): Promise<UserProfile> {
  const updated: UserProfile = { ...profile, ...patch };
  saveLocalTrialSession(updated);

  if (profile.authMode !== 'local_trial' && isSupabaseConfigured && supabase) {
    try {
      await supabase
        .from('profiles')
        .update({
          subscription_status: updated.subscription_status,
          subscription_expires_at: updated.subscription_expires_at,
          credits_remaining: updated.credits_remaining,
          trial_blocked_reason: updated.trial_blocked_reason,
        })
        .eq('id', profile.uid);
    } catch {
      // ignore if table absent
    }

    try {
      await supabase.auth.updateUser({
        data: {
          subscription_status: updated.subscription_status,
          subscription_expires_at: updated.subscription_expires_at,
          credits_remaining: updated.credits_remaining,
        },
      });
    } catch {
      // ignore metadata update failure
    }
  }

  return updated;
}

export async function saveLeadRecord(
  uid: string,
  payload: Omit<EnrichedLead, 'id'>,
  authMode: UserProfile['authMode'] = 'supabase'
): Promise<EnrichedLead> {
  const newLead: EnrichedLead = {
    id: generateId(),
    ...payload,
  };

  if (authMode !== 'local_trial' && isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('enriched_leads')
        .insert({
          uid,
          company_name: payload.companyName,
          website: payload.website,
          contact_name: payload.contactName,
          role: payload.role,
          email_pattern: payload.emailPattern,
          verified_email: payload.verifiedEmail,
          linkedin_url: payload.linkedinUrl,
          location: payload.location,
          industry: payload.industry,
          pain_point_summary: payload.painPointSummary,
          buying_triggers: payload.buyingTriggers || [],
          services_offered: payload.servicesOffered || [],
          target_audience: payload.targetAudience || '',
          icebreakers: payload.icebreakers || [],
          status: payload.status,
          notes: payload.notes,
          pitches: payload.pitches || null,
          created_at: payload.createdAt,
          updated_at: payload.updatedAt,
        })
        .select('id')
        .single();

      if (!error && data?.id) {
        newLead.id = String(data.id);
      }
    } catch {
      // fall back to local ID
    }
  }

  const existing = readJson<EnrichedLead[]>(LEADS_KEY(uid), []);
  writeJson(LEADS_KEY(uid), [newLead, ...existing]);
  return newLead;
}

export async function updateLeadRecord(
  uid: string,
  leadId: string,
  patch: Partial<EnrichedLead>,
  authMode: UserProfile['authMode'] = 'supabase'
): Promise<EnrichedLead[]> {
  const updatedAt = patch.updatedAt || new Date().toISOString();
  const existing = readJson<EnrichedLead[]>(LEADS_KEY(uid), []);
  const next = existing.map((l) =>
    l.id === leadId ? { ...l, ...patch, updatedAt } : l
  );
  writeJson(LEADS_KEY(uid), next);

  if (authMode !== 'local_trial' && isSupabaseConfigured && supabase) {
    try {
      const dbPatch: Record<string, unknown> = { updated_at: updatedAt };
      if (patch.status !== undefined) dbPatch.status = patch.status;
      if (patch.notes !== undefined) dbPatch.notes = patch.notes;
      if (patch.pitches !== undefined) dbPatch.pitches = patch.pitches;
      await supabase.from('enriched_leads').update(dbPatch).eq('id', leadId).eq('uid', uid);
    } catch {
      // ignore if table absent
    }
  }

  return next;
}

export async function deleteLeadRecord(
  uid: string,
  leadId: string,
  authMode: UserProfile['authMode'] = 'supabase'
): Promise<EnrichedLead[]> {
  const existing = readJson<EnrichedLead[]>(LEADS_KEY(uid), []);
  const next = existing.filter((l) => l.id !== leadId);
  writeJson(LEADS_KEY(uid), next);

  if (authMode !== 'local_trial' && isSupabaseConfigured && supabase) {
    try {
      await supabase.from('enriched_leads').delete().eq('id', leadId).eq('uid', uid);
    } catch {
      // ignore
    }
  }

  return next;
}

export async function saveOfferProfileRecord(
  offer: OfferProfile,
  authMode: UserProfile['authMode'] = 'supabase'
): Promise<OfferProfile> {
  writeJson(OFFER_KEY(offer.uid), offer);

  if (authMode !== 'local_trial' && isSupabaseConfigured && supabase) {
    try {
      await supabase.from('offer_profiles').upsert(
        {
          uid: offer.uid,
          company_name: offer.companyName,
          offer_description: offer.offerDescription,
          target_result: offer.targetResult,
          case_study_proof: offer.caseStudyProof,
          booking_link: offer.bookingLink,
          updated_at: offer.updatedAt,
        },
        { onConflict: 'uid' }
      );
    } catch {
      // ignore
    }
  }

  return offer;
}

export async function recordPayPalPayment(
  profile: UserProfile,
  paymentInput: Omit<PaymentSubmission, 'id'>
): Promise<{ payment: PaymentSubmission; updatedProfile: UserProfile }> {
  const payment: PaymentSubmission = {
    id: generateId(),
    ...paymentInput,
  };

  if (profile.authMode !== 'local_trial' && isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('payments')
        .insert({
          uid: payment.uid,
          user_email: payment.userEmail,
          app_name: payment.appName,
          provider: payment.provider,
          paypal_order_id: payment.paypalOrderId,
          payer_email: payment.payerEmail,
          amount: payment.amount,
          currency: payment.currency,
          amount_usd: payment.amountUSD,
          status: payment.status,
          created_at: payment.createdAt,
        })
        .select('id')
        .single();
      if (!error && data?.id) {
        payment.id = String(data.id);
      }
    } catch {
      // ignore
    }
  }

  const existingPayments = readJson<PaymentSubmission[]>(PAYMENTS_KEY(profile.uid), []);
  writeJson(PAYMENTS_KEY(profile.uid), [payment, ...existingPayments]);

  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const updatedProfile = await updateProfileCreditsOrStatus(profile, {
    subscription_status: 'active',
    subscription_expires_at: expiresAt,
    credits_remaining: 1000,
    trial_blocked_reason: null,
  });

  // Also ensure active profile is mirrored even if local trial wasn't saved yet
  if (!getSavedLocalTrialSession()) {
    saveLocalTrialSession(updatedProfile);
  }

  return { payment, updatedProfile };
}

export async function loadSeoSettings(): Promise<SeoSettings> {
  const fallback: SeoSettings = {
    googleSiteVerification: import.meta.env.VITE_GOOGLE_SITE_VERIFICATION || '',
    canonicalDomain: import.meta.env.VITE_APP_URL || 'https://example.com',
  };
  const local = readJson<SeoSettings>(SEO_KEY, fallback);
  if (!isSupabaseConfigured || !supabase) return local;
  try {
    const { data, error } = await supabase
      .from('seo_settings')
      .select('*')
      .eq('id', 'seo')
      .maybeSingle();
    if (!error && data) {
      const d = data as Record<string, unknown>;
      const merged: SeoSettings = {
        googleSiteVerification: String(
          d.google_site_verification || fallback.googleSiteVerification
        ),
        canonicalDomain: String(d.canonical_domain || fallback.canonicalDomain),
        updatedAt: d.updated_at ? String(d.updated_at) : undefined,
      };
      writeJson(SEO_KEY, merged);
      return merged;
    }
  } catch {
    // ignore
  }
  return local;
}

export async function saveSeoSettingsRecord(settings: SeoSettings): Promise<SeoSettings> {
  const updated: SeoSettings = {
    ...settings,
    updatedAt: new Date().toISOString(),
  };
  writeJson(SEO_KEY, updated);
  if (!isSupabaseConfigured || !supabase) return updated;
  try {
    await supabase.from('seo_settings').upsert(
      {
        id: 'seo',
        google_site_verification: updated.googleSiteVerification,
        canonical_domain: updated.canonicalDomain,
        updated_at: updated.updatedAt,
      },
      { onConflict: 'id' }
    );
  } catch {
    // ignore
  }
  return updated;
}

export async function loadAdminPayments(fallbackPayments: PaymentSubmission[]): Promise<PaymentSubmission[]> {
  if (!isSupabaseConfigured || !supabase) return fallbackPayments;
  try {
    const { data, error } = await supabase
      .from('payments')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && Array.isArray(data)) {
      return data.map((p: Record<string, unknown>) => ({
        id: String(p.id),
        uid: String(p.uid),
        userEmail: String(p.user_email || ''),
        appName: String(p.app_name || 'VeloLead'),
        provider: 'paypal',
        paypalOrderId: String(p.paypal_order_id || ''),
        payerEmail: String(p.payer_email || ''),
        amount: Number(p.amount ?? 99),
        currency: String(p.currency || 'USD'),
        amountUSD: Number(p.amount_usd ?? 99),
        status: (p.status as PaymentSubmission['status']) || 'completed',
        createdAt: String(p.created_at || new Date().toISOString()),
      }));
    }
  } catch {
    // ignore
  }
  return fallbackPayments;
}
