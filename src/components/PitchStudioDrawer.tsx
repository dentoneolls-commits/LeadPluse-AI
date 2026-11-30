import React, { useState } from 'react';
import {
  X,
  Copy,
  Check,
  RefreshCw,
  Mail,
  MessageSquare,
  Linkedin,
  Sparkles,
} from 'lucide-react';
import type { EnrichedLead, OfferProfile, OutreachPitches, PitchTone } from '../types';

interface PitchStudioDrawerProps {
  lead: EnrichedLead | null;
  offerProfile: OfferProfile | null;
  isLocked: boolean;
  onClose: () => void;
  onSavePitches: (leadId: string, pitches: OutreachPitches) => Promise<void>;
  onRequireUpgrade: () => void;
}

const TONES: PitchTone[] = ['Direct', 'Friendly', 'Case-Study Driven'];

export const PitchStudioDrawer: React.FC<PitchStudioDrawerProps> = ({
  lead,
  offerProfile,
  isLocked,
  onClose,
  onSavePitches,
  onRequireUpgrade,
}) => {
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedTone, setSelectedTone] = useState<PitchTone>(
    lead?.pitches?.tone || 'Direct'
  );

  React.useEffect(() => {
    if (lead?.pitches?.tone) {
      setSelectedTone(lead.pitches.tone);
    }
    setError('');
  }, [lead?.id, lead?.pitches?.tone]);

  if (!lead) return null;

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setError('Clipboard access was blocked by the browser.');
    }
  };

  const handleGenerate = async (toneToUse: PitchTone) => {
    if (isLocked) {
      onRequireUpgrade();
      return;
    }
    setSelectedTone(toneToUse);
    setGenerating(true);
    setError('');
    try {
      const resp = await fetch('/api/pitches/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lead,
          offerProfile,
          tone: toneToUse,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to generate outreach pitches.');
      }
      await onSavePitches(lead.id, data.pitches);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to generate outreach pitches.');
    } finally {
      setGenerating(false);
    }
  };

  const buildMailtoHref = (subject: string, body: string) => {
    const email = lead.verifiedEmail || '';
    return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const pitches = lead.pitches;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pitch-drawer-title"
    >
      <div className="w-full max-w-2xl bg-white h-full overflow-y-auto border-l border-slate-200 shadow-2xl flex flex-col">
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 id="pitch-drawer-title" className="text-lg font-bold text-slate-900 truncate">
              {lead.contactName} · {lead.companyName}
            </h3>
            <p className="text-xs text-slate-500 truncate mt-0.5">
              {lead.role} · {lead.verifiedEmail}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 shrink-0"
            aria-label="Close pitch drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 flex-1">
          {/* Tone Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <div className="text-xs font-semibold text-slate-700 mb-2">Regenerate Tone</div>
              <div className="flex flex-wrap gap-1.5">
                {TONES.map((tone) => (
                  <button
                    key={tone}
                    type="button"
                    disabled={generating}
                    onClick={() => handleGenerate(tone)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      selectedTone === tone && pitches
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {tone}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={generating}
              onClick={() => handleGenerate(selectedTone)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              {generating ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  {pitches ? 'Regenerate Sequence' : 'Generate Multi-Channel Pitches'}
                </>
              )}
            </button>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-800">
              {error}
            </div>
          )}

          {!pitches ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-900">
                No outreach sequence generated for {lead.companyName} yet.
              </p>
              <p className="text-xs text-slate-600 max-w-md mx-auto">
                Click &ldquo;Generate Multi-Channel Pitches&rdquo; above to draft a 3-step Cold Email sequence, LinkedIn Connection Note, and WhatsApp opener using your Offer Profile.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* 1. 3-Step Cold Email Sequence */}
              <section className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Mail className="w-4 h-4 text-blue-700" />
                  <span>3-Step Cold Email Sequence</span>
                </div>

                <div className="space-y-3">
                  {pitches.emailSequence?.map((step) => {
                    const copyId = `email-${step.step}`;
                    const fullEmail = `Subject: ${step.subject}\n\n${step.body}`;
                    return (
                      <div
                        key={step.step}
                        className="rounded-xl border border-slate-200 bg-[#FAFAFA] p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-700">
                            Step {step.step} · {step.label}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => copyText(copyId, fullEmail)}
                              className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
                            >
                              {copiedKey === copyId ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  Copy
                                </>
                              )}
                            </button>
                            <a
                              href={buildMailtoHref(step.subject, step.body)}
                              className="min-h-[34px] px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 flex items-center gap-1.5"
                            >
                              <Mail className="w-3.5 h-3.5" />
                              Open Email
                            </a>
                          </div>
                        </div>
                        <div className="text-xs font-semibold text-slate-900">
                          Subject: {step.subject}
                        </div>
                        <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                          {step.body}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 2. LinkedIn Connection Note & DM */}
              <section className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Linkedin className="w-4 h-4 text-blue-700" />
                  <span>LinkedIn Connection Note &amp; Follow-Up DM</span>
                </div>

                <div className="rounded-xl border border-slate-200 bg-[#FAFAFA] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                      Connection Note ({pitches.linkedinNote?.length || 0}/300 chars)
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText('li-note', pitches.linkedinNote)}
                      className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
                    >
                      {copiedKey === 'li-note' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy Note
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-sm text-slate-800 whitespace-pre-wrap">{pitches.linkedinNote}</p>

                  <div className="border-t border-slate-200 pt-3 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">Follow-Up DM</span>
                    <button
                      type="button"
                      onClick={() => copyText('li-dm', pitches.linkedinDm)}
                      className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
                    >
                      {copiedKey === 'li-dm' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy DM
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-sm text-slate-800 whitespace-pre-wrap">{pitches.linkedinDm}</p>
                </div>
              </section>

              {/* 3. WhatsApp / Cold Call Opener */}
              <section className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <MessageSquare className="w-4 h-4 text-blue-700" />
                  <span>WhatsApp / Cold Call Opener Script</span>
                </div>

                <div className="rounded-xl border border-slate-200 bg-[#FAFAFA] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">Value-First Hook</span>
                    <button
                      type="button"
                      onClick={() => copyText('wa-script', pitches.whatsappScript)}
                      className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
                    >
                      {copiedKey === 'wa-script' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy Script
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                    {pitches.whatsappScript}
                  </p>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
