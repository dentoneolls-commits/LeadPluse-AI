import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Globe,
  Download,
  Save,
  ShieldAlert,
} from 'lucide-react';
import { loadAdminPayments, saveSeoSettingsRecord } from '../utils/veloLeadStore';
import type { PaymentSubmission, SeoSettings } from '../types';

interface AdminPanelViewProps {
  seoSettings: SeoSettings;
  userPayments: PaymentSubmission[];
  onSeoUpdated: (next: SeoSettings) => void;
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  seoSettings,
  userPayments,
  onSeoUpdated,
}) => {
  const [payments, setPayments] = useState<PaymentSubmission[]>(userPayments);
  const [verificationCode, setVerificationCode] = useState(
    seoSettings.googleSiteVerification || ''
  );
  const defaultAppUrl = (import.meta.env.VITE_APP_URL || 'https://example.com').replace(/\/+$/, '');
  const [canonicalDomain, setCanonicalDomain] = useState(
    seoSettings.canonicalDomain || defaultAppUrl
  );
  const [savingSeo, setSavingSeo] = useState(false);
  const [seoMessage, setSeoMessage] = useState('');

  useEffect(() => {
    setVerificationCode(seoSettings.googleSiteVerification || '');
    if (seoSettings.canonicalDomain) {
      setCanonicalDomain(seoSettings.canonicalDomain);
    }
  }, [seoSettings.googleSiteVerification, seoSettings.canonicalDomain]);

  useEffect(() => {
    let active = true;
    loadAdminPayments(userPayments).then((items) => {
      if (active) setPayments(items);
    });
    return () => {
      active = false;
    };
  }, [userPayments]);

  const handleSaveSeo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSeo(true);
    setSeoMessage('');
    try {
      const cleanDomain = (canonicalDomain.trim() || defaultAppUrl).replace(/\/+$/, '');
      const saved = await saveSeoSettingsRecord({
        googleSiteVerification: verificationCode.trim(),
        canonicalDomain: cleanDomain,
      });
      onSeoUpdated(saved);
      setSeoMessage('Saved Google Search Console settings.');
    } catch (err: unknown) {
      setSeoMessage(err instanceof Error ? `Error: ${err.message}` : 'Failed to save SEO settings.');
    } finally {
      setSavingSeo(false);
    }
  };

  const handleDownloadSitemap = () => {
    const liveBase = (canonicalDomain.trim() || defaultAppUrl).replace(/\/+$/, '');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${liveBase}/</loc>
  </url>
</urlset>`;
    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sitemap.xml';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900">
          Admin PayPal Ledger &amp; Search Console SEO
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Monitor completed PayPal subscriptions and manage Google Search Console verification for VeloLead.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900">
              PayPal Live Transactions ({payments.length})
            </h3>
            <p className="text-xs text-slate-500">
              PayPal payments automatically unlock VeloLead Pro Plan features for 30 days.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <ShieldAlert className="w-4 h-4 text-blue-700" />
            <span>24h Trial Active</span>
          </div>
        </div>

        {payments.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No PayPal transactions recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {payments.map((p) => (
              <div
                key={p.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="font-mono text-sm font-bold text-slate-900">
                      {p.paypalOrderId || p.id}
                    </span>
                    <span className="text-xs text-slate-500">·</span>
                    <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {p.currency || 'USD'} {(p.amount ?? p.amountUSD ?? 99).toLocaleString('en-US')}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    Account: {p.userEmail} · Payer: {p.payerEmail || p.userEmail} ·{' '}
                    {new Date(p.createdAt).toLocaleString()}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{p.status === 'completed' ? 'Completed · Active' : p.status}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <Globe className="w-5 h-5 text-blue-700" />
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900">
              Google Search Console &amp; Sitemap Export
            </h3>
            <p className="text-xs text-slate-500">
              Dynamically applies your verification token to <code className="font-mono">&lt;meta name=&quot;google-site-verification&quot;&gt;</code> and exports <code className="font-mono">sitemap.xml</code>.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveSeo} className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="gsc-code" className="block text-xs font-semibold text-slate-700 mb-1">
              Google Site Verification Code
            </label>
            <input
              id="gsc-code"
              type="text"
              value={verificationCode}
              onChange={(e) => setVerificationCode(e.target.value)}
              placeholder="Paste verification token"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="seo-domain" className="block text-xs font-semibold text-slate-700 mb-1">
              Live Production Domain (for Sitemap)
            </label>
            <input
              id="seo-domain"
              type="url"
              value={canonicalDomain}
              onChange={(e) => setCanonicalDomain(e.target.value)}
              placeholder="https://example.com"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={savingSeo}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-60 flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                {savingSeo ? 'Saving...' : 'Save Search Console Settings'}
              </button>

              <button
                type="button"
                onClick={handleDownloadSitemap}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 flex items-center gap-2"
              >
                <Download className="w-4 h-4 text-blue-700" />
                Download sitemap.xml
              </button>
            </div>

            {seoMessage && (
              <span className="text-xs font-medium text-emerald-700">{seoMessage}</span>
            )}
          </div>
        </form>
      </section>
    </div>
  );
};
