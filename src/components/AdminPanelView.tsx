import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  XCircle,
  Globe,
  Download,
  Save,
  Database,
} from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { initFirebaseServices, handleFirestoreError, OperationType } from '../firebase';
import type { PaymentSubmission, SeoSettings } from '../types';

interface AdminPanelViewProps {
  seoSettings: SeoSettings;
  onOpenFirebaseConfig: () => void;
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  seoSettings,
  onOpenFirebaseConfig,
}) => {
  const [payments, setPayments] = useState<PaymentSubmission[]>([]);
  const [filter, setFilter] = useState<'pending' | 'all'>('pending');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState('');

  const [verificationCode, setVerificationCode] = useState(
    seoSettings.googleSiteVerification || ''
  );
  const [canonicalDomain, setCanonicalDomain] = useState(
    seoSettings.canonicalDomain || (typeof window !== 'undefined' ? window.location.origin : 'https://leadpulse.ai')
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
    const { db } = initFirebaseServices();
    if (!db) return;

    const q = query(collection(db, 'payments'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items: PaymentSubmission[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PaymentSubmission, 'id'>),
        }));
        setPayments(items);
        setPaymentError('');
      },
      (err) => {
        const handled = handleFirestoreError(err, OperationType.LIST, 'payments');
        setPaymentError(handled.message);
      }
    );

    return () => unsub();
  }, []);

  const handleApprove = async (payment: PaymentSubmission) => {
    const { db } = initFirebaseServices();
    if (!db) return;
    setProcessingId(payment.id);
    setPaymentError('');
    try {
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      const batch = writeBatch(db);

      batch.update(doc(db, 'payments', payment.id), {
        status: 'approved',
        approvedAt: now.toISOString(),
      });

      batch.update(doc(db, 'users', payment.uid), {
        subscription_status: 'active',
        subscription_expires_at: expiresAt.toISOString(),
        credits_remaining: 1000,
      });

      await batch.commit();
    } catch (err: unknown) {
      const handled = handleFirestoreError(err, OperationType.UPDATE, `payments/${payment.id}`);
      setPaymentError(handled.message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (payment: PaymentSubmission) => {
    const { db } = initFirebaseServices();
    if (!db) return;
    setProcessingId(payment.id);
    setPaymentError('');
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'payments', payment.id), {
        status: 'rejected',
      });
      await batch.commit();
    } catch (err: unknown) {
      const handled = handleFirestoreError(err, OperationType.UPDATE, `payments/${payment.id}`);
      setPaymentError(handled.message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleSaveSeo = async (e: React.FormEvent) => {
    e.preventDefault();
    const { db } = initFirebaseServices();
    if (!db) return;
    setSavingSeo(true);
    setSeoMessage('');
    try {
      const cleanDomain = canonicalDomain.trim().replace(/\/+$/, '');
      await setDoc(doc(db, 'settings', 'seo'), {
        googleSiteVerification: verificationCode.trim(),
        canonicalDomain: cleanDomain,
        updatedAt: new Date().toISOString(),
      });
      setSeoMessage('Saved Google Search Console settings to Firestore.');
    } catch (err: unknown) {
      const handled = handleFirestoreError(err, OperationType.WRITE, 'settings/seo');
      setSeoMessage(`Error: ${handled.message}`);
    } finally {
      setSavingSeo(false);
    }
  };

  const handleDownloadSitemap = () => {
    const liveBase = (
      canonicalDomain.trim() ||
      (typeof window !== 'undefined' ? window.location.origin : 'https://leadpulse.ai')
    ).replace(/\/+$/, '');
    const today = new Date().toISOString().slice(0, 10);
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${liveBase}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${liveBase}/#capabilities</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${liveBase}/#pricing</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
</urlset>
`;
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

  const visiblePayments =
    filter === 'pending' ? payments.filter((p) => p.status === 'pending') : payments;

  return (
    <div className="space-y-8 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Admin Approval &amp; Search Console SEO
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Approve pending M-Pesa Pochi la Biashara payments in one click and manage Google Search Console verification.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenFirebaseConfig}
          className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Database className="w-4 h-4 text-blue-700" />
          Firebase Config
        </button>
      </div>

      {/* Real-Time M-Pesa Payments Queue */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900">
              M-Pesa Verification Queue
            </h3>
            <p className="text-xs text-slate-500">
              Approving activates the user&rsquo;s Pro Plan subscription for 30 days in Firestore.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setFilter('pending')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                filter === 'pending' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Pending ({payments.filter((p) => p.status === 'pending').length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                filter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              All ({payments.length})
            </button>
          </div>
        </div>

        {paymentError && (
          <div className="m-6 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-800">
            {paymentError}
          </div>
        )}

        {visiblePayments.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {filter === 'pending'
              ? 'No pending M-Pesa verification codes right now.'
              : 'No M-Pesa payment submissions yet.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {visiblePayments.map((p) => (
              <div
                key={p.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="font-mono text-sm font-bold text-slate-900">
                      {p.mpesaCode}
                    </span>
                    <span className="text-xs text-slate-500">·</span>
                    <span className="font-mono text-xs text-slate-700">{p.senderPhone}</span>
                    <span className="text-xs text-slate-500">·</span>
                    <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      KES {p.amountKES?.toLocaleString('en-US') || '13,000'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {p.userEmail} · Submitted {new Date(p.createdAt).toLocaleString()}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {p.status === 'pending' ? (
                    <>
                      <button
                        type="button"
                        disabled={processingId === p.id}
                        onClick={() => handleApprove(p)}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-60 flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Approve (30 Days)
                      </button>
                      <button
                        type="button"
                        disabled={processingId === p.id}
                        onClick={() => handleReject(p)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <XCircle className="w-4 h-4 text-red-600" />
                        Reject
                      </button>
                    </>
                  ) : (
                    <span
                      className={`text-xs font-semibold ${
                        p.status === 'approved' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {p.status === 'approved' ? 'Approved · Active' : 'Rejected'}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Google Search Console & Sitemap Generator */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <Globe className="w-5 h-5 text-blue-700" />
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900">
              Google Search Console &amp; Sitemap Export
            </h3>
            <p className="text-xs text-slate-500">
              Saved to Firestore <code className="font-mono">settings/seo</code> and dynamically applied to <code className="font-mono">&lt;meta name=&quot;google-site-verification&quot;&gt;</code> on load.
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
              placeholder="Paste verification token (e.g. abc123XYZ...)"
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
              placeholder="https://your-domain.com"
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
