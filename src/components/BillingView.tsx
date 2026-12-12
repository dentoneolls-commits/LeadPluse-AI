import React, { useState } from 'react';
import { Globe, CheckCircle2, ShieldCheck } from 'lucide-react';
import { SUPPORTED_CURRENCIES, formatProPrice } from '../utils/currency';
import { PayPalCheckoutButton } from './PayPalCheckoutButton';
import type { PaymentSubmission, UserProfile } from '../types';

interface BillingViewProps {
  userProfile: UserProfile;
  userPayments: PaymentSubmission[];
  onPaymentSuccess?: (payment: PaymentSubmission, updatedProfile: UserProfile) => void;
}

export const BillingView: React.FC<BillingViewProps> = ({
  userProfile,
  userPayments,
  onPaymentSuccess,
}) => {
  const [currency, setCurrency] = useState('USD');
  const priceInfo = formatProPrice(currency);
  const isProActive =
    userProfile.subscription_status === 'active' &&
    (!userProfile.subscription_expires_at ||
      new Date(userProfile.subscription_expires_at).getTime() > Date.now());

  return (
    <div className="space-y-8 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            VeloLead Pro Plan &amp; PayPal Billing
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Unlock unlimited lead enrichment, company intelligence, and multi-channel AI pitch generation for 30 days.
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
        <div className="lg:col-span-6 space-y-6">
          <div className="rounded-2xl border border-slate-900 bg-slate-900 text-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-blue-300">VeloLead Pro Plan</span>
              <span className="font-mono text-xs text-slate-300">
                Status: {userProfile.subscription_status.toUpperCase()}
              </span>
            </div>
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <span className="font-mono text-4xl font-bold tabular-nums">{priceInfo.formatted}</span>
              <span className="text-sm text-slate-300">/ month · {priceInfo.note}</span>
            </div>
            <ul className="space-y-2 text-xs text-slate-300 pt-2 border-t border-slate-800">
              <li>· Unlimited B2B Lead Finder &amp; 1-Click Domain Enricher</li>
              <li>· Unlimited 3-Step Cold Email, LinkedIn DM &amp; WhatsApp Scripts</li>
              <li>· Instant Tone Regeneration &amp; CRM CSV Export</li>
              <li>· Instant 30-day activation upon PayPal payment confirmation</li>
            </ul>
          </div>

          {userProfile.trial_blocked_reason && !isProActive && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-xs text-amber-900 space-y-1">
              <div className="font-bold text-sm">24-Hour Free Trial Limit Reached</div>
              <p>{userProfile.trial_blocked_reason} Upgrade below with PayPal to unlock full workspace access.</p>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900">
              Pay Securely with PayPal
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Complete checkout with PayPal or debit/credit card. Your VeloLead Pro Plan activates automatically as soon as payment succeeds.
            </p>
          </div>

          {isProActive ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3 text-sm text-emerald-900">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
              <div>
                <div className="font-bold">VeloLead Pro Plan Active</div>
                <p className="text-xs mt-0.5">
                  All paid features are unlocked
                  {userProfile.subscription_expires_at
                    ? ` until ${new Date(userProfile.subscription_expires_at).toLocaleDateString()}.`
                    : '.'}
                </p>
              </div>
            </div>
          ) : (
            <PayPalCheckoutButton
              userProfile={userProfile}
              currencyCode={currency}
              onPaymentSuccess={onPaymentSuccess}
            />
          )}

          <div className="flex items-center gap-2 text-xs text-slate-500 pt-2 border-t border-slate-100">
            <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Processed securely via Live PayPal Checkout · Instant VeloLead Pro unlock</span>
          </div>

          {userPayments.length > 0 && (
            <div className="pt-4 border-t border-slate-200">
              <h4 className="text-xs font-semibold text-slate-700 mb-3">Your PayPal Transactions</h4>
              <div className="space-y-2.5">
                {userPayments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-mono font-bold text-slate-900">
                        Order {p.paypalOrderId || p.id.slice(0, 10)}
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        {p.payerEmail || p.userEmail} · {p.currency || 'USD'}{' '}
                        {(p.amount ?? p.amountUSD ?? 99).toLocaleString('en-US')}
                      </div>
                    </div>
                    <span className="text-emerald-700 font-semibold flex items-center gap-1 shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      {p.status === 'completed' ? 'Completed' : p.status}
                    </span>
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
