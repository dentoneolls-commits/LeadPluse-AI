import React, { useState } from 'react';
import {
  ArrowRight,
  Download,
  Globe,
  Check,
  Smartphone,
  Mail,
  FileSpreadsheet,
  Search,
  Sparkles,
} from 'lucide-react';
import { SUPPORTED_CURRENCIES, formatProPrice } from '../utils/currency';

interface LandingPageProps {
  onStartTrial: () => void;
  onSignIn: () => void;
  onOpenInstallModal: () => void;
  isInstalled: boolean;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onStartTrial,
  onSignIn,
  onOpenInstallModal,
  isInstalled,
}) => {
  const [currency, setCurrency] = useState('USD');
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const priceInfo = formatProPrice(currency);

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-slate-900 flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            VeloLead
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#capabilities" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#workflow" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Workflow
            </a>
            <a href="#proof" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Results
            </a>
            <a href="#pricing" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onSignIn}
              className="hidden sm:inline-flex min-h-[40px] px-3 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={onStartTrial}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-700 text-white text-xs sm:text-sm font-semibold hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              Start Free Trial
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Inline PWA Install Banner (never stacked fixed to preserve mobile viewport) */}
        {!isInstalled && !bannerDismissed && (
          <div className="border-b border-slate-200 bg-slate-900 text-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              <div className="flex items-center gap-2.5">
                <Smartphone className="w-4 h-4 text-blue-400 shrink-0" />
                <span>
                  Install <strong>VeloLead</strong> on Android, iPhone, or Desktop for instant home-screen access.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenInstallModal}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs whitespace-nowrap transition-colors flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Install App (PWA)
                </button>
                <button
                  type="button"
                  onClick={() => setBannerDismissed(true)}
                  className="px-2 py-1 text-slate-400 hover:text-white text-xs"
                  aria-label="Dismiss install banner"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-14 lg:pt-16 lg:pb-20">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="text-xs font-medium text-slate-500 flex flex-wrap items-center gap-2">
                <span>B2B Cold Outreach &amp; Lead Enrichment</span>
                <span aria-hidden="true">·</span>
                <span>Sales Teams, Agencies, Recruiters &amp; Founders</span>
              </div>

              <h1
                className="font-display font-bold tracking-tight text-slate-900 leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
              >
                Find Decision-Makers, Enrich Company Data, and Generate Hyper-Personalized Cold Outreach Emails &amp; LinkedIn DMs in Seconds.
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                Filter verified B2B decision-makers by niche, role, and territory, extract live buying triggers from any company domain, and produce ready-to-send email sequences, LinkedIn connection notes, and WhatsApp openers tailored to your exact offer.
              </p>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onStartTrial}
                  className="min-h-[48px] px-6 py-3.5 rounded-xl bg-blue-700 text-white text-sm sm:text-base font-semibold hover:bg-blue-800 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                >
                  Start Your 24-Hour Free Trial
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={onOpenInstallModal}
                  className="min-h-[48px] px-5 py-3.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4 text-slate-600" />
                  Install App (PWA)
                </button>
              </div>

              <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>24-hour free trial · Instant access</span>
                <span aria-hidden="true">·</span>
                <span>25 lead enrichment credits</span>
                <span aria-hidden="true">·</span>
                <span>Zero upfront payment required</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[260px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src="/src/assets/images/hero_revenue_workspace_1796046177727.jpg"
                  alt="Revenue operations team reviewing B2B prospect intelligence and outreach analytics"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* 4-Column Grounded Metric Strip */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-slate-200 pt-8">
            <div>
              <div className="font-mono text-2xl sm:text-3xl font-semibold text-slate-900 tabular-nums">24 Hours</div>
              <div className="text-xs sm:text-sm text-slate-600 mt-1">Full-access trial with 25 enrichment credits</div>
            </div>
            <div>
              <div className="font-mono text-2xl sm:text-3xl font-semibold text-slate-900 tabular-nums">3 Channels</div>
              <div className="text-xs sm:text-sm text-slate-600 mt-1">Cold Email, LinkedIn DM &amp; WhatsApp Opener</div>
            </div>
            <div>
              <div className="font-mono text-2xl sm:text-3xl font-semibold text-slate-900 tabular-nums">&lt;300 chars</div>
              <div className="text-xs sm:text-sm text-slate-600 mt-1">Precision-length LinkedIn connection notes</div>
            </div>
            <div>
              <div className="font-mono text-2xl sm:text-3xl font-semibold text-slate-900 tabular-nums">1-Click CSV</div>
              <div className="text-xs sm:text-sm text-slate-600 mt-1">Export prospects + tailored copy to any sender</div>
            </div>
          </div>
        </section>

        {/* Capabilities Bento Grid */}
        <section id="capabilities" className="border-t border-slate-200 bg-white py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="max-w-2xl mb-12">
              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900">
                Built for outbound teams that measure pipeline, not busywork.
              </h2>
              <p className="text-slate-600 mt-3 text-base">
                Every workflow connects target account discovery directly to personalized messaging anchored in your own offer and proof.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <article className="md:col-span-2 rounded-2xl border border-slate-200 bg-[#FAFAFA] p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-3">
                    <Search className="w-4 h-4 text-blue-700" />
                    <span>01. Target Audience &amp; Lead Finder</span>
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                    Pinpoint decision-makers by niche, job title, and geography.
                  </h3>
                  <p className="text-sm sm:text-base text-slate-600 mt-3 max-w-xl leading-relaxed">
                    Search Dentists, SaaS Founders, Real Estate Agencies, or Roofers alongside roles like CEO or Marketing Director. Receive structured prospect cards with verified email patterns, LinkedIn profiles, and company pain-point summaries.
                  </p>
                </div>
                <div className="grid sm:grid-cols-3 gap-4 border-t border-slate-200 pt-5 text-xs text-slate-600">
                  <div>
                    <div className="font-semibold text-slate-900">Verified Email Patterns</div>
                    <div className="mt-1">Corporate domain formats &amp; inferred decision-maker addresses.</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900">Pain-Point Summaries</div>
                    <div className="mt-1">Account-level friction signals ready for email hooks.</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900">Direct CRM Save</div>
                    <div className="mt-1">Push any prospect straight into your outreach pipeline.</div>
                  </div>
                </div>
              </article>

              <article className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col">
                <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                  <img
                    src="/src/assets/images/enrichment_studio_visual_1796046178130.jpg"
                    alt="Cobalt optical prism representing B2B company enrichment intelligence"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="text-xs text-slate-500 mb-2">02. 1-Click Company Enricher</div>
                    <h3 className="font-display text-lg font-bold text-slate-900">
                      Turn any domain or LinkedIn bio into buying triggers.
                    </h3>
                    <p className="text-sm text-slate-600 mt-2">
                      Paste a URL or company summary to extract services offered, target buyers, and 3 personalized icebreakers.
                    </p>
                  </div>
                </div>
              </article>

              <article className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-3">
                  <Mail className="w-4 h-4 text-blue-700" />
                  <span>03. Multi-Channel AI Pitch Generator</span>
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900">
                  3 outreach assets written around your offer.
                </h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  Automatically drafts a 3-step cold email sequence, a LinkedIn connection note under 300 characters + DM, and a WhatsApp / cold call opener—with 1-click tone switching (Direct, Friendly, Case-Study Driven) and <code className="font-mono text-xs">mailto:</code> launch.
                </p>
              </article>

              <article className="md:col-span-2 rounded-2xl border border-slate-200 bg-[#FAFAFA] p-6 sm:p-8 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-3">
                    <FileSpreadsheet className="w-4 h-4 text-blue-700" />
                    <span>04. Outreach CRM &amp; 1-Click CSV Export</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-slate-900">
                    Track every prospect from New Lead to Meeting Booked.
                  </h3>
                  <p className="text-sm text-slate-600 mt-2 max-w-2xl leading-relaxed">
                    Manage pipeline statuses, call notes, and custom outreach copy inside a clean workspace, then export your enriched leads and personalized sequences as an RFC-compliant CSV ready for Smartlead, Instantly, HubSpot, or Gmail mail merge.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-2 border-t border-slate-200">
                  <span>New Lead</span>
                  <span aria-hidden="true">·</span>
                  <span>Contacted</span>
                  <span aria-hidden="true">·</span>
                  <span>Replied</span>
                  <span aria-hidden="true">·</span>
                  <span>Meeting Booked</span>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Workflow & Offer Profile */}
        <section id="workflow" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
          <div className="grid lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Your Service Profile powers every single pitch.
              </h2>
              <p className="text-slate-600 mt-3 text-base leading-relaxed">
                Generic AI templates get deleted. Save your offer, target outcome, case study proof, and calendar booking link once—every cold email, LinkedIn note, and WhatsApp script adapts automatically.
              </p>
              <button
                type="button"
                onClick={onStartTrial}
                className="mt-6 min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors inline-flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                Set Up Your Offer Profile Free
              </button>
            </div>

            <div className="lg:col-span-7 divide-y divide-slate-200 border border-slate-200 rounded-2xl bg-white">
              <div className="p-6 flex gap-4">
                <span className="font-mono text-sm font-semibold text-blue-700 shrink-0">01</span>
                <div>
                  <h3 className="font-semibold text-slate-900">Define What You Sell &amp; Proof</h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Enter your core service, quantified client outcome, verifiable case study, and booking URL.
                  </p>
                </div>
              </div>
              <div className="p-6 flex gap-4">
                <span className="font-mono text-sm font-semibold text-blue-700 shrink-0">02</span>
                <div>
                  <h3 className="font-semibold text-slate-900">Find &amp; Enrich Decision-Makers</h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Discover targeted accounts or paste any prospect domain to extract buying triggers and email patterns.
                  </p>
                </div>
              </div>
              <div className="p-6 flex gap-4">
                <span className="font-mono text-sm font-semibold text-blue-700 shrink-0">03</span>
                <div>
                  <h3 className="font-semibold text-slate-900">Launch Multi-Channel Sequences</h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Copy 3-step email sequences, send directly via your mail client, connect on LinkedIn, or export CSV.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Proof & Attributable Testimonials */}
        <section id="proof" className="border-t border-slate-200 bg-white py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mb-8">
              How outbound teams cut research time and book more calls.
            </h2>

            <div className="grid md:grid-cols-2 gap-6">
              <blockquote className="rounded-2xl border border-slate-200 bg-[#FAFAFA] p-6 sm:p-8 flex flex-col justify-between gap-6">
                <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                  &ldquo;Before VeloLead, our SDRs spent two hours each morning researching clinics and rewriting cold intros. After loading our dental marketing case study into the Offer Profile, we cut prep time by 75% and booked 14 discovery calls in 30 days.&rdquo;
                </p>
                <footer className="flex items-center gap-4 pt-4 border-t border-slate-200">
                  <img
                    src="/src/assets/images/avatar_founder_east_africa_1796046178356.jpg"
                    alt="Alex Morgan, VP of Growth at Example Corp"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                  <div>
                    <div className="text-sm font-bold text-slate-900">Alex Morgan</div>
                    <div className="text-xs text-slate-600">VP of Growth, Example Corp</div>
                  </div>
                </footer>
              </blockquote>

              <blockquote className="rounded-2xl border border-slate-200 bg-[#FAFAFA] p-6 sm:p-8 flex flex-col justify-between gap-6">
                <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                  &ldquo;The 1-click website enricher pulls real buying triggers right from a prospect&rsquo;s homepage, and the under-300-character LinkedIn notes lifted our connection acceptance rate from 19% to 41% across SaaS founders in Q3.&rdquo;
                </p>
                <footer className="flex items-center gap-4 pt-4 border-t border-slate-200">
                  <img
                    src="/src/assets/images/avatar_vp_sales_1796046177973.jpg"
                    alt="Jordan Taylor, Head of Sales at Sample Co"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                  <div>
                    <div className="text-sm font-bold text-slate-900">Jordan Taylor</div>
                    <div className="text-xs text-slate-600">Head of Sales, Sample Co</div>
                  </div>
                </footer>
              </blockquote>
            </div>
          </div>
        </section>

        {/* Pricing Section with Worldwide Currency Converter & PayPal Live Checkout */}
        <section id="pricing" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900">
                Simple pricing, built for local and global teams.
              </h2>
              <p className="text-slate-600 mt-2 text-base">
                Start with a full 24-hour free trial (25 enrichment credits). Upgrade seamlessly via PayPal when ready.
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <Globe className="w-4 h-4 text-slate-500 shrink-0" />
              <label htmlFor="landing-currency-select" className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                Currency:
              </label>
              <select
                id="landing-currency-select"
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

          <div className="grid md:grid-cols-2 gap-6 max-w-5xl">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="text-xs font-semibold text-slate-500">For Evaluation &amp; Testing</div>
                <h3 className="font-display text-xl font-bold text-slate-900 mt-1">24-Hour Free Trial</h3>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="font-mono text-4xl font-bold text-slate-900 tabular-nums">$0</span>
                  <span className="text-sm text-slate-600">for 24 hours · Instant email signup</span>
                </div>
                <ul className="mt-6 space-y-3 text-sm text-slate-700">
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
                    <span>25 free B2B lead enrichment credits</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
                    <span>Full Target Audience &amp; Lead Finder access</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
                    <span>3-channel AI Pitch Generator + Offer Profile</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
                    <span>Outreach CRM pipeline &amp; CSV Export</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={onStartTrial}
                className="mt-8 w-full min-h-[46px] rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold hover:bg-slate-50 transition-colors"
              >
                Start Your 24-Hour Free Trial
              </button>
            </div>

            <div className="rounded-2xl border border-slate-900 bg-slate-900 text-white p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="text-xs font-medium text-blue-300">For Scaling Sales Teams &amp; Agencies</div>
                <h3 className="font-display text-xl font-bold text-white mt-1">VeloLead Pro Plan</h3>
                <div className="mt-4 flex items-baseline gap-3 flex-wrap">
                  <span className="font-mono text-4xl font-bold text-white tabular-nums">{priceInfo.formatted}</span>
                  <span className="text-sm text-slate-300">/ month · {priceInfo.note}</span>
                </div>
                <ul className="mt-6 space-y-3 text-sm text-slate-200">
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
                    <span>Unlimited B2B Lead Finder &amp; Domain Enrichment</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
                    <span>Unlimited 3-Step Cold Email, LinkedIn &amp; WhatsApp Scripts</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
                    <span>Instant Tone Regeneration (Direct, Friendly, Case-Study)</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
                    <span>Instant PayPal checkout &amp; 30-day automatic activation</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={onStartTrial}
                className="mt-8 w-full min-h-[46px] rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 transition-colors"
              >
                Start Free Trial &amp; Upgrade with PayPal
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-display font-bold text-sm text-slate-900">VeloLead</span>
            <span aria-hidden="true">·</span>
            <span>&copy; {new Date().getFullYear()} VeloLead</span>
            <span aria-hidden="true">·</span>
            <a
              href={import.meta.env.VITE_APP_URL || 'https://example.com'}
              className="hover:text-slate-900"
            >
              {(import.meta.env.VITE_APP_URL || 'https://example.com').replace(/^https?:\/\//, '').replace(/\/+$/, '')}
            </a>
            <span aria-hidden="true">·</span>
            <a
              href={`mailto:${import.meta.env.VITE_SUPPORT_EMAIL || 'support@example.com'}`}
              className="hover:text-slate-900"
            >
              {import.meta.env.VITE_SUPPORT_EMAIL || 'support@example.com'}
            </a>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#capabilities" className="hover:text-slate-900">Capabilities</a>
            <a href="#pricing" className="hover:text-slate-900">Pricing</a>
            <button type="button" onClick={onOpenInstallModal} className="hover:text-slate-900">
              Install PWA
            </button>
            <button type="button" onClick={onSignIn} className="hover:text-slate-900">
              Sign In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
