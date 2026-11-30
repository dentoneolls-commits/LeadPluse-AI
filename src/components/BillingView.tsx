import React, { useState } from 'react';
import { Check, Copy, Globe, Send, Clock, CheckCircle2, XCircle } from 'lucide-react';
import { addDoc, collection, doc, updateDoc } from 'firebase/firestore';
import { initFirebaseServices, handleFirestoreError, OperationType } from '../firebase';
import { SUPPORTED_CURRENCIES, formatProPrice } from '../utils/currency';
import type { PaymentSubmission, UserProfile } from '../types';

interface BillingViewProps {
  userProfile: UserProfile;
  userPayments: PaymentSubmission[];
}

export const BillingView: React.FC<BillingViewProps> = ({ userProfile, userPayments }) => {
  const [currency, setCurrency] = useState('USD');
  const [mpesaCode, setMpesaCode] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [copiedNumber, setCopiedNumber] = useState(false);

  const priceInfo = formatProPrice(currency);
  const { db } = initFirebaseServices();

  const copyPochiNumber = async () => {
    try {
      await navigator.clipboard.writeText('0707312715');
      setCopiedNumber(true);
      setTimeout(() => setCopiedNumber(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const cleanCode = mpesaCode.trim().toUpperCase();
    const cleanPhone = senderPhone.trim();
    if (cleanCode.length < 6) {
      setError('Enter a valid M-Pesa confirmation code (e.g. SJK892L10P).');
      return;
    }
    if (cleanPhone.length < 9) {
      setError('Enter the sender phone number used for M-Pesa.');
      return;
    }
    if (!db) {
      setError('Firebase Firestore is not connected.');
      return;
    }

    setSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      await addDoc(collection(db, 'payments'), {
        uid: userProfile.uid,
        userEmail: userProfile.email,
        appName: 'LeadPulse AI',
        mpesaCode: cleanCode,
        senderPhone: cleanPhone,
        amountKES: 13000,
        status: 'pending',
        createdAt: nowIso,
      });

      if (userProfile.subscription_status !== 'active') {
        await updateDoc(doc(db, 'users', userProfile.uid), {
          subscription_status: 'pending',
        });
      }

      setMpesaCode('');
      setSenderPhone('');
      setSuccess('Payment submitted! Your M-Pesa code is pending admin verification.');
    } catch (err: unknown) {
      const parsed = handleFirestoreError(err, OperationType.WRITE, 'payments');
      setError(parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Pro Plan &amp; M-Pesa Pochi la Biashara Billing
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Unlock unlimited lead enrichment and multi-channel AI pitch generation for 30 days.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-slate-500 shrink-0" />
          <label htmlFor="billing-currency" className="text-xs font-semibold text-slate-700 whitespace-nowrap">
            Currency:
          </label>
          <select
            id="billing-currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} — {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Plan + M-Pesa Instructions */}
        <div className="lg:col-span-6 space-y-6">
          <div className="rounded-2xl border border-slate-900 bg-slate-900 text-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-blue-300">LeadPulse Pro Plan</span>
              <span className="font-mono text-xs text-slate-300">
                Status: {userProfile.subscription_status.toUpperCase()}
              </span>
            </div>
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <span className="font-mono text-4xl font-bold tabular-nums">{priceInfo.formatted}</span>
              <span className="text-sm text-slate-300">/ month · {priceInfo.note}</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Includes unlimited Lead Finder queries, 1-click website enrichment, unlimited 3-channel AI pitches, and CSV export.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-slate-900">
              M-Pesa Pochi la Biashara Payment Instructions
            </h3>
            <dl className="divide-y divide-slate-100 text-sm">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-600">Payment Method</dt>
                <dd className="font-semibold text-slate-900">M-Pesa → Pochi la Biashara</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-600">Pochi la Biashara Number</dt>
                <dd className="flex items-center gap-2">
                  <span className="font-mono font-bold text-slate-900 text-base tabular-nums">0707312715</span>
                  <button
                    type="button"
                    onClick={copyPochiNumber}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1"
                  >
                    {copiedNumber ? (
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
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-600">Amount</dt>
                <dd className="font-mono font-bold text-slate-900 tabular-nums">
                  KES 13,000 ($99 USD equiv.)
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Right: Payment Verification Form */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-lg font-bold text-slate-900">
            Submit Payment Verification
          </h3>
          <p className="text-xs text-slate-600 mt-1">
            After sending KES 13,000 via M-Pesa Pochi la Biashara to 0707312715, submit your confirmation code below.
          </p>

          <form onSubmit={handleSubmitPayment} className="mt-5 space-y-4">
            <div>
              <label htmlFor="mpesa-code" className="block text-xs font-semibold text-slate-700 mb-1">
                M-Pesa Transaction Code
              </label>
              <input
                id="mpesa-code"
                type="text"
                required
                value={mpesaCode}
                onChange={(e) => setMpesaCode(e.target.value)}
                placeholder="e.g. SJK892L10P"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm uppercase text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div>
              <label htmlFor="sender-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                Sender Phone Number
              </label>
              <input
                id="sender-phone"
                type="tel"
                required
                value={senderPhone}
                onChange={(e) => setSenderPhone(e.target.value)}
                placeholder="e.g. 0712345678 or +254712345678"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-800">
                {error}
              </div>
            )}

            {success && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Submitting...' : 'Submit M-Pesa Code for Approval'}
            </button>
          </form>

          {/* Payment Submission History */}
          {userPayments.length > 0 && (
            <div className="mt-6 pt-5 border-t border-slate-200">
              <h4 className="text-xs font-semibold text-slate-700 mb-3">Your Submitted Payments</h4>
              <div className="space-y-2.5">
                {userPayments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-mono font-bold text-slate-900">{p.mpesaCode}</div>
                      <div className="text-slate-500 mt-0.5">
                        {p.senderPhone} · KES {p.amountKES.toLocaleString('en-US')}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 font-semibold shrink-0">
                      {p.status === 'approved' ? (
                        <span className="text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="w-4 h-4" />
                          Approved
                        </span>
                      ) : p.status === 'rejected' ? (
                        <span className="text-red-700 flex items-center gap-1">
                          <XCircle className="w-4 h-4" />
                          Rejected
                        </span>
                      ) : (
                        <span className="text-amber-700 flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          Pending
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
