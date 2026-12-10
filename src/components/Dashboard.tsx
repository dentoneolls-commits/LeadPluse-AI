import React, { useState } from 'react';
import {
  Search,
  Globe,
  Users,
  Settings,
  CreditCard,
  ShieldCheck,
  LogOut,
  Download,
  ExternalLink,
  Plus,
  Check,
  Sparkles,
  Trash2,
  FileSpreadsheet,
  Lock,
  Mail,
} from 'lucide-react';
import { addDoc, collection, deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { initFirebaseServices, handleFirestoreError, OperationType } from '../firebase';
import { exportLeadsToCsv } from '../utils/csv';
import { PitchStudioDrawer } from './PitchStudioDrawer';
import { BillingView } from './BillingView';
import { AdminPanelView } from './AdminPanelView';
import type {
  EnrichedLead,
  LeadStatus,
  OfferProfile,
  OutreachPitches,
  PaymentSubmission,
  SeoSettings,
  UserProfile,
} from '../types';

type DashboardTab = 'finder' | 'enricher' | 'crm' | 'offer' | 'billing' | 'admin';

interface DashboardProps {
  userProfile: UserProfile;
  leads: EnrichedLead[];
  offerProfile: OfferProfile | null;
  userPayments: PaymentSubmission[];
  seoSettings: SeoSettings;
  isInstalled: boolean;
  onOpenInstallModal: () => void;
  onOpenFirebaseConfig: () => void;
}

const INDUSTRY_PRESETS = ['Dentists', 'SaaS Founders', 'Real Estate Agencies', 'Roofers'];
const CRM_STATUSES: LeadStatus[] = ['New Lead', 'Contacted', 'Replied', 'Meeting Booked'];

interface FinderCandidate {
  companyName: string;
  website: string;
  contactName: string;
  role: string;
  emailPattern: string;
  verifiedEmail: string;
  linkedinUrl: string;
  location?: string;
  industry?: string;
  painPointSummary: string;
  buyingTriggers?: string[];
  servicesOffered?: string[];
  targetAudience?: string;
  icebreakers?: string[];
}

export const Dashboard: React.FC<DashboardProps> = ({
  userProfile,
  leads,
  offerProfile,
  userPayments,
  seoSettings,
  isInstalled,
  onOpenInstallModal,
  onOpenFirebaseConfig,
}) => {
  const [activeTab, setActiveTab] = useState<DashboardTab>('finder');
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);

  // Lead Finder state
  const [industry, setIndustry] = useState('SaaS Founders');
  const [jobTitle, setJobTitle] = useState('CEO / Founder');
  const [location, setLocation] = useState('Global');
  const [searching, setSearching] = useState(false);
  const [finderResults, setFinderResults] = useState<FinderCandidate[]>([]);
  const [finderError, setFinderError] = useState('');
  const [savedNames, setSavedNames] = useState<Record<string, boolean>>({});

  // Company Enricher state
  const [enrichInput, setEnrichInput] = useState('');
  const [enriching, setEnriching] = useState(false);
  const [enrichedResult, setEnrichedResult] = useState<FinderCandidate | null>(null);
  const [enrichError, setEnrichError] = useState('');

  // CRM state
  const [crmSearch, setCrmSearch] = useState('');
  const [crmStatusFilter, setCrmStatusFilter] = useState<'All' | LeadStatus>('All');
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');

  // Offer Profile state
  const [offerCompany, setOfferCompany] = useState(offerProfile?.companyName || userProfile.businessName || '');
  const [offerDesc, setOfferDesc] = useState(offerProfile?.offerDescription || '');
  const [offerTargetResult, setOfferTargetResult] = useState(offerProfile?.targetResult || '');
  const [offerCaseStudy, setOfferCaseStudy] = useState(offerProfile?.caseStudyProof || '');
  const [offerBookingLink, setOfferBookingLink] = useState(offerProfile?.bookingLink || '');
  const [savingOffer, setSavingOffer] = useState(false);
  const [offerSavedMsg, setOfferSavedMsg] = useState('');

  React.useEffect(() => {
    if (offerProfile) {
      setOfferCompany(offerProfile.companyName || '');
      setOfferDesc(offerProfile.offerDescription || '');
      setOfferTargetResult(offerProfile.targetResult || '');
      setOfferCaseStudy(offerProfile.caseStudyProof || '');
      setOfferBookingLink(offerProfile.bookingLink || '');
    }
  }, [offerProfile]);

  const [nowMs, setNowMs] = React.useState(() => Date.now());
  React.useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const trialEndsMs = new Date(userProfile.trial_ends_at).getTime();
  const remainingMs = Math.max(0, trialEndsMs - nowMs);
  const hoursLeft = Math.floor(remainingMs / (1000 * 60 * 60));
  const minutesLeft = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
  const isProActive =
    userProfile.subscription_status === 'active' &&
    (!userProfile.subscription_expires_at ||
      new Date(userProfile.subscription_expires_at).getTime() > nowMs);
  const isTrialExpired =
    !isProActive &&
    (userProfile.subscription_status === 'expired' || trialEndsMs <= nowMs);
  const isLocked = isTrialExpired || (!isProActive && userProfile.credits_remaining <= 0);
  const isAdmin =
    userProfile.role === 'admin' || userProfile.email.toLowerCase() === 'dentoneolls@gmail.com';

  const selectedLead = leads.find((l) => l.id === selectedLeadId) || null;

  const handleLogout = async () => {
    const { auth } = initFirebaseServices();
    if (auth) {
      await signOut(auth);
    }
  };

  const deductTrialCredits = async (amount: number) => {
    if (isProActive) return;
    const { db } = initFirebaseServices();
    if (!db) return;
    const nextCredits = Math.max(0, (userProfile.credits_remaining ?? 0) - amount);
    try {
      await updateDoc(doc(db, 'users', userProfile.uid), {
        credits_remaining: nextCredits,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userProfile.uid}`);
    }
  };

  const handleFindLeads = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) {
      setActiveTab('billing');
      return;
    }
    setSearching(true);
    setFinderError('');
    try {
      const resp = await fetch('/api/leads/find', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          industry,
          jobTitle,
          location,
          count: 4,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to find leads.');
      }
      const found: FinderCandidate[] = Array.isArray(data.leads) ? data.leads : [];
      setFinderResults(found);
      if (found.length > 0) {
        await deductTrialCredits(found.length);
      }
    } catch (err: unknown) {
      setFinderError(err instanceof Error ? err.message : 'Failed to generate prospects.');
    } finally {
      setSearching(false);
    }
  };

  const handleEnrichCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) {
      setActiveTab('billing');
      return;
    }
    setEnriching(true);
    setEnrichError('');
    try {
      const resp = await fetch('/api/leads/enrich', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domainOrText: enrichInput }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to enrich company.');
      }
      setEnrichedResult(data.enriched);
      await deductTrialCredits(1);
    } catch (err: unknown) {
      setEnrichError(err instanceof Error ? err.message : 'Enrichment failed.');
    } finally {
      setEnriching(false);
    }
  };

  const saveLeadToCrm = async (candidate: FinderCandidate, openPitchesAfter = false) => {
    const { db } = initFirebaseServices();
    if (!db) return;
    const nowIso = new Date().toISOString();
    try {
      const docRef = await addDoc(collection(db, 'enriched_leads'), {
        uid: userProfile.uid,
        companyName: candidate.companyName,
        website: candidate.website || '',
        contactName: candidate.contactName || '',
        role: candidate.role || '',
        emailPattern: candidate.emailPattern || '',
        verifiedEmail: candidate.verifiedEmail || '',
        linkedinUrl: candidate.linkedinUrl || '',
        location: candidate.location || location,
        industry: candidate.industry || industry,
        painPointSummary: candidate.painPointSummary || '',
        buyingTriggers: candidate.buyingTriggers || [],
        servicesOffered: candidate.servicesOffered || [],
        targetAudience: candidate.targetAudience || '',
        icebreakers: candidate.icebreakers || [],
        status: 'New Lead' as LeadStatus,
        notes: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      setSavedNames((prev) => ({ ...prev, [`${candidate.companyName}-${candidate.contactName}`]: true }));
      if (openPitchesAfter) {
        setSelectedLeadId(docRef.id);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'enriched_leads');
    }
  };

  const handleSavePitches = async (leadId: string, pitches: OutreachPitches) => {
    const { db } = initFirebaseServices();
    if (!db) return;
    try {
      await updateDoc(doc(db, 'enriched_leads', leadId), {
        pitches,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      throw handleFirestoreError(err, OperationType.UPDATE, `enriched_leads/${leadId}`);
    }
  };

  const handleUpdateLeadStatus = async (leadId: string, status: LeadStatus) => {
    const { db } = initFirebaseServices();
    if (!db) return;
    try {
      await updateDoc(doc(db, 'enriched_leads', leadId), {
        status,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `enriched_leads/${leadId}`);
    }
  };

  const handleSaveNotes = async (leadId: string) => {
    const { db } = initFirebaseServices();
    if (!db) return;
    try {
      await updateDoc(doc(db, 'enriched_leads', leadId), {
        notes: notesDraft,
        updatedAt: new Date().toISOString(),
      });
      setEditingNotesId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `enriched_leads/${leadId}`);
    }
  };

  const handleDeleteLead = async (leadId: string) => {
    const { db } = initFirebaseServices();
    if (!db) return;
    try {
      await deleteDoc(doc(db, 'enriched_leads', leadId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `enriched_leads/${leadId}`);
    }
  };

  const handleSaveOfferProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const { db } = initFirebaseServices();
    if (!db) return;
    setSavingOffer(true);
    setOfferSavedMsg('');
    try {
      await setDoc(doc(db, 'offer_profiles', userProfile.uid), {
        uid: userProfile.uid,
        companyName: offerCompany.trim(),
        offerDescription: offerDesc.trim(),
        targetResult: offerTargetResult.trim(),
        caseStudyProof: offerCaseStudy.trim(),
        bookingLink: offerBookingLink.trim(),
        updatedAt: new Date().toISOString(),
      });
      setOfferSavedMsg('Offer profile saved. All future AI pitches will use this positioning.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `offer_profiles/${userProfile.uid}`);
    } finally {
      setSavingOffer(false);
    }
  };

  const filteredLeads = leads.filter((l) => {
    const matchesStatus = crmStatusFilter === 'All' || l.status === crmStatusFilter;
    const q = crmSearch.trim().toLowerCase();
    const matchesQuery =
      !q ||
      l.companyName.toLowerCase().includes(q) ||
      l.contactName.toLowerCase().includes(q) ||
      l.verifiedEmail.toLowerCase().includes(q) ||
      l.role.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const navItems: { id: DashboardTab; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    { id: 'finder', label: 'Lead Finder', shortLabel: 'Finder', icon: <Search className="w-4 h-4" /> },
    { id: 'enricher', label: 'Company Enricher', shortLabel: 'Enricher', icon: <Globe className="w-4 h-4" /> },
    { id: 'crm', label: `Outreach CRM (${leads.length})`, shortLabel: 'CRM', icon: <Users className="w-4 h-4" /> },
    { id: 'offer', label: 'Offer Profile', shortLabel: 'Offer', icon: <Settings className="w-4 h-4" /> },
    { id: 'billing', label: 'Pro & PayPal', shortLabel: 'Billing', icon: <CreditCard className="w-4 h-4" /> },
    ...(isAdmin
      ? [{ id: 'admin' as DashboardTab, label: 'Admin Panel', shortLabel: 'Admin', icon: <ShieldCheck className="w-4 h-4" /> }]
      : []),
  ];

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-slate-900 flex flex-col lg:flex-row pb-16 lg:pb-0">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-20">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">
            LeadPulse AI
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[42px] px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          {!isInstalled && (
            <button
              type="button"
              onClick={onOpenInstallModal}
              className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-2"
            >
              <Download className="w-3.5 h-3.5 text-blue-700" />
              Install App (PWA)
            </button>
          )}
          <div className="px-1">
            <div className="text-xs font-semibold text-slate-900 truncate">
              {userProfile.businessName || 'Workspace'}
            </div>
            <div className="text-[11px] text-slate-500 truncate">{userProfile.email}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 flex items-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Compact Top Bar */}
        <header className="sticky top-0 z-20 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden font-display font-bold text-base text-slate-900 whitespace-nowrap">
              LeadPulse AI
            </span>
            <span className="hidden lg:inline text-sm font-semibold text-slate-900 truncate">
              {navItems.find((n) => n.id === activeTab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="font-mono text-xs text-slate-600 tabular-nums hidden sm:inline">
              {isProActive
                ? 'Pro Active'
                : isTrialExpired
                ? 'Trial Ended · 0 Credits'
                : `${hoursLeft}h ${minutesLeft}m Trial · ${userProfile.credits_remaining} Credits`}
            </span>
            {!isProActive && (
              <button
                type="button"
                onClick={() => setActiveTab('billing')}
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 whitespace-nowrap"
              >
                Upgrade Pro
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="lg:hidden min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Trial Countdown / Status Banner inside scrollable canvas */}
        <div
          className={`border-b px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm ${
            isLocked
              ? 'bg-red-50 border-red-200 text-red-900'
              : isProActive
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-blue-50 border-blue-200 text-slate-900'
          }`}
        >
          <div className="font-medium">
            {isProActive ? (
              <span>
                Pro Plan Active — Unlimited B2B Lead Finder, Company Enricher &amp; Multi-Channel AI Pitches.
              </span>
            ) : isLocked ? (
              <span>
                {userProfile.trial_blocked_reason
                  ? userProfile.trial_blocked_reason
                  : isTrialExpired
                  ? 'Your 24-hour free trial has ended.'
                  : 'You have used all 25 free trial credits.'}{' '}
                Upgrade via PayPal ($99/mo) to unlock all Pro features immediately.
              </span>
            ) : (
              <span className="tabular-nums">
                <strong>
                  {hoursLeft}h {minutesLeft}m Left in Your 24-Hour Free Trial
                </strong>{' '}
                · {userProfile.credits_remaining} Enrichment Credits Remaining
              </span>
            )}
          </div>

          {!isProActive && (
            <button
              type="button"
              onClick={() => setActiveTab('billing')}
              className="font-semibold text-blue-700 hover:underline whitespace-nowrap"
            >
              Upgrade with PayPal →
            </button>
          )}
        </div>

        {/* Tab Viewports */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full">
          {/* 1. LEAD FINDER */}
          {activeTab === 'finder' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Target Audience &amp; Lead Finder
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Filter decision-makers by niche, job title, and region to generate enriched B2B prospect cards.
                </p>
              </div>

              {isLocked && (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <Lock className="w-5 h-5 text-red-700 mt-0.5 shrink-0" />
                    <div>
                      <h3 className="font-bold text-sm text-red-900">Lead Search Locked</h3>
                      <p className="text-xs text-red-800 mt-0.5">
                        Upgrade to LeadPulse Pro ($99 per month via PayPal) to unlock unlimited prospect searches.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('billing')}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-red-700 text-white text-xs font-semibold hover:bg-red-800 whitespace-nowrap shrink-0"
                  >
                    Upgrade Now
                  </button>
                </div>
              )}

              <form
                onSubmit={handleFindLeads}
                className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500">Quick Niches:</span>
                  {INDUSTRY_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setIndustry(preset)}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                        industry === preset
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="finder-industry" className="block text-xs font-semibold text-slate-700 mb-1">
                      Target Industry / Niche
                    </label>
                    <input
                      id="finder-industry"
                      type="text"
                      required
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      placeholder="e.g. Dentists, SaaS Founders"
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="finder-role" className="block text-xs font-semibold text-slate-700 mb-1">
                      Job Title / Role
                    </label>
                    <input
                      id="finder-role"
                      type="text"
                      required
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      placeholder="e.g. CEO, Founder, Marketing Director"
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="finder-location" className="block text-xs font-semibold text-slate-700 mb-1">
                      Location
                    </label>
                    <input
                      id="finder-location"
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="City, Country, or Global"
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>

                {finderError && (
                  <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-800">
                    {finderError}
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={searching || isLocked}
                    className="min-h-[44px] px-6 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50 transition-colors flex items-center gap-2"
                  >
                    <Search className="w-4 h-4" />
                    {searching ? 'Finding Decision-Makers...' : 'Find Enriched Prospects'}
                  </button>
                </div>
              </form>

              {finderResults.length > 0 && (
                <div className="grid md:grid-cols-2 gap-4">
                  {finderResults.map((item, idx) => {
                    const key = `${item.companyName}-${item.contactName}`;
                    const isSaved = Boolean(savedNames[key]);
                    return (
                      <article
                        key={`${key}-${idx}`}
                        className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-3">
                          <div>
                            <div className="text-xs text-slate-500">
                              {item.industry || industry} · {item.location || location}
                            </div>
                            <h3 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                              {item.companyName}
                            </h3>
                            <div className="text-sm font-medium text-slate-800 mt-1">
                              {item.contactName} — {item.role}
                            </div>
                          </div>

                          <div className="text-xs space-y-1 text-slate-600 border-t border-slate-100 pt-3">
                            <div>
                              <span className="font-semibold text-slate-700">Email:</span>{' '}
                              <span className="font-mono text-slate-900">{item.verifiedEmail}</span>
                            </div>
                            <div>
                              <span className="font-semibold text-slate-700">Pattern:</span>{' '}
                              <span className="font-mono">{item.emailPattern}</span>
                            </div>
                            <div className="flex flex-wrap gap-4 pt-1">
                              {item.website && (
                                <a
                                  href={item.website}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-blue-700 hover:underline inline-flex items-center gap-1"
                                >
                                  Website <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                              {item.linkedinUrl && (
                                <a
                                  href={item.linkedinUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-blue-700 hover:underline inline-flex items-center gap-1"
                                >
                                  LinkedIn <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          </div>

                          <p className="text-xs text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                            <strong className="text-slate-800">Pain-Point Summary:</strong>{' '}
                            {item.painPointSummary}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                          <button
                            type="button"
                            disabled={isSaved}
                            onClick={() => saveLeadToCrm(item, false)}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 flex items-center gap-1.5"
                          >
                            {isSaved ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                Saved in CRM
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5" />
                                Save to CRM
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              await saveLeadToCrm(item, true);
                              setActiveTab('crm');
                            }}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 flex items-center gap-1.5"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            Save &amp; Write Pitches
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 2. 1-CLICK COMPANY & WEBSITE ENRICHER */}
          {activeTab === 'enricher' && (
            <div className="space-y-6 max-w-4xl">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  1-Click Company &amp; Website Enricher
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Paste any company domain or LinkedIn summary to extract buying triggers, services offered, target audience, and personalized icebreakers.
                </p>
              </div>

              <form
                onSubmit={handleEnrichCompany}
                className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
              >
                <div>
                  <label htmlFor="enrich-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Company Domain or LinkedIn Summary
                  </label>
                  <textarea
                    id="enrich-input"
                    rows={4}
                    required
                    value={enrichInput}
                    onChange={(e) => setEnrichInput(e.target.value)}
                    placeholder="e.g. stripe.com  OR  Paste a prospect's LinkedIn About section / company bio..."
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                {enrichError && (
                  <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-800">
                    {enrichError}
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={enriching || isLocked}
                    className="min-h-[44px] px-6 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50 flex items-center gap-2"
                  >
                    <Globe className="w-4 h-4" />
                    {enriching ? 'Analyzing & Enriching...' : 'Enrich Company Data'}
                  </button>
                </div>
              </form>

              {enrichedResult && (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                    <div>
                      <h3 className="font-display text-xl font-bold text-slate-900">
                        {enrichedResult.companyName}
                      </h3>
                      <div className="text-xs text-slate-600 mt-1">
                        {enrichedResult.contactName} · {enrichedResult.role} ·{' '}
                        <span className="font-mono">{enrichedResult.verifiedEmail}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={async () => {
                        await saveLeadToCrm(enrichedResult, true);
                        setActiveTab('crm');
                      }}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 flex items-center gap-2 whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="w-4 h-4" />
                      Save &amp; Generate 3-Channel Pitches
                    </button>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-6 text-sm">
                    <div>
                      <h4 className="text-xs font-semibold text-slate-500 mb-2">Buying Triggers</h4>
                      <ul className="space-y-2 text-slate-800">
                        {enrichedResult.buyingTriggers?.map((t, i) => (
                          <li key={i} className="flex gap-2">
                            <span className="font-mono text-xs text-blue-700">0{i + 1}.</span>
                            <span>{t}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h4 className="text-xs font-semibold text-slate-500 mb-2">Services Offered</h4>
                      <ul className="space-y-2 text-slate-800">
                        {enrichedResult.servicesOffered?.map((s, i) => (
                          <li key={i} className="flex gap-2">
                            <span className="font-mono text-xs text-slate-500">·</span>
                            <span>{s}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="border-t border-slate-200 pt-4 space-y-2 text-sm">
                    <div className="text-xs font-semibold text-slate-500">Target Audience</div>
                    <p className="text-slate-800">{enrichedResult.targetAudience}</p>
                  </div>

                  <div className="border-t border-slate-200 pt-4 space-y-2">
                    <div className="text-xs font-semibold text-slate-500">Personalized Icebreakers</div>
                    <div className="space-y-2">
                      {enrichedResult.icebreakers?.map((ice, i) => (
                        <div
                          key={i}
                          className="rounded-xl border border-slate-200 bg-[#FAFAFA] px-4 py-3 text-sm text-slate-800"
                        >
                          {ice}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. OUTREACH CRM & CSV EXPORT */}
          {activeTab === 'crm' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900">
                    Outreach CRM Pipeline
                  </h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Synced in real time with Firestore. Manage statuses, edit notes, open AI pitch sequences, or export CSV.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={filteredLeads.length === 0}
                  onClick={() => exportLeadsToCsv(filteredLeads)}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Export to CSV ({filteredLeads.length})
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                <input
                  type="search"
                  value={crmSearch}
                  onChange={(e) => setCrmSearch(e.target.value)}
                  placeholder="Search company, contact, or email..."
                  className="sm:max-w-xs min-h-[42px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />

                <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-xl">
                  {(['All', ...CRM_STATUSES] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setCrmStatusFilter(status)}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        crmStatusFilter === status
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              {filteredLeads.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
                  <p className="text-sm font-semibold text-slate-900">No leads in this view yet.</p>
                  <p className="text-xs text-slate-600">
                    Run a search in Lead Finder or enrich a domain in Company Enricher to add prospects to your pipeline.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('finder')}
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
                  >
                    Go to Lead Finder
                  </button>
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block rounded-2xl border border-slate-200 bg-white overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 bg-slate-50">
                          <th className="py-3 px-4">Company &amp; Contact</th>
                          <th className="py-3 px-4">Email</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4">Notes</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {filteredLeads.map((lead) => (
                          <tr key={lead.id} className="hover:bg-slate-50/60">
                            <td className="py-3.5 px-4 align-top">
                              <div className="font-semibold text-slate-900">{lead.companyName}</div>
                              <div className="text-xs text-slate-600 mt-0.5">
                                {lead.contactName} · {lead.role}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 align-top font-mono text-xs text-slate-700">
                              {lead.verifiedEmail}
                            </td>
                            <td className="py-3.5 px-4 align-top">
                              <select
                                value={lead.status}
                                onChange={(e) =>
                                  handleUpdateLeadStatus(lead.id, e.target.value as LeadStatus)
                                }
                                aria-label={`Status for ${lead.companyName}`}
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                              >
                                {CRM_STATUSES.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3.5 px-4 align-top max-w-xs">
                              {editingNotesId === lead.id ? (
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={notesDraft}
                                    onChange={(e) => setNotesDraft(e.target.value)}
                                    className="w-full rounded-lg border border-slate-300 px-2 py-1 text-xs"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleSaveNotes(lead.id)}
                                    className="px-2 py-1 rounded-lg bg-slate-900 text-white text-xs"
                                  >
                                    Save
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingNotesId(lead.id);
                                    setNotesDraft(lead.notes || '');
                                  }}
                                  className="text-xs text-left text-slate-600 hover:text-slate-900"
                                >
                                  {lead.notes || 'Add note...'}
                                </button>
                              )}
                            </td>
                            <td className="py-3.5 px-4 align-top text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setSelectedLeadId(lead.id)}
                                  className="px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 whitespace-nowrap flex items-center gap-1"
                                >
                                  <Mail className="w-3.5 h-3.5" />
                                  {lead.pitches ? 'View Pitches' : 'AI Pitches'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteLead(lead.id)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50"
                                  aria-label={`Delete ${lead.companyName}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden space-y-3">
                    {filteredLeads.map((lead) => (
                      <div
                        key={lead.id}
                        className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-slate-900">{lead.companyName}</div>
                            <div className="text-xs text-slate-600">
                              {lead.contactName} · {lead.role}
                            </div>
                            <div className="font-mono text-xs text-slate-700 mt-1">
                              {lead.verifiedEmail}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteLead(lead.id)}
                            className="p-2 rounded-lg text-slate-400 hover:text-red-700"
                            aria-label={`Delete ${lead.companyName}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                          <select
                            value={lead.status}
                            onChange={(e) =>
                              handleUpdateLeadStatus(lead.id, e.target.value as LeadStatus)
                            }
                            aria-label={`Status for ${lead.companyName}`}
                            className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900"
                          >
                            {CRM_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => setSelectedLeadId(lead.id)}
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 whitespace-nowrap flex items-center gap-1.5"
                          >
                            <Mail className="w-3.5 h-3.5" />
                            {lead.pitches ? 'View Pitches' : 'AI Pitches'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* 4. USER OFFER PROFILE SETUP */}
          {activeTab === 'offer' && (
            <div className="space-y-6 max-w-3xl">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Service / Offer Profile
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Every AI-generated cold email, LinkedIn DM, and WhatsApp script automatically pitches your exact offer and proof.
                </p>
              </div>

              <form
                onSubmit={handleSaveOfferProfile}
                className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
              >
                <div>
                  <label htmlFor="offer-company" className="block text-xs font-semibold text-slate-700 mb-1">
                    Your Company / Brand Name
                  </label>
                  <input
                    id="offer-company"
                    type="text"
                    required
                    value={offerCompany}
                    onChange={(e) => setOfferCompany(e.target.value)}
                    placeholder="Apex Growth Partners"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="offer-desc" className="block text-xs font-semibold text-slate-700 mb-1">
                    What You Sell (Core Offer / Service)
                  </label>
                  <textarea
                    id="offer-desc"
                    rows={3}
                    required
                    value={offerDesc}
                    onChange={(e) => setOfferDesc(e.target.value)}
                    placeholder="We build high-converting patient booking funnels and automated SMS follow-up systems for multi-location dental clinics."
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="offer-result" className="block text-xs font-semibold text-slate-700 mb-1">
                    Target Result / Quantified Outcome
                  </label>
                  <input
                    id="offer-result"
                    type="text"
                    required
                    value={offerTargetResult}
                    onChange={(e) => setOfferTargetResult(e.target.value)}
                    placeholder="20+ booked high-value implant consultations in 60 days"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="offer-case" className="block text-xs font-semibold text-slate-700 mb-1">
                    Case Study Proof
                  </label>
                  <textarea
                    id="offer-case"
                    rows={2}
                    value={offerCaseStudy}
                    onChange={(e) => setOfferCaseStudy(e.target.value)}
                    placeholder="Helped BrightSmile Dental in Nairobi add KES 2.1M in new patient revenue in 45 days."
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="offer-booking" className="block text-xs font-semibold text-slate-700 mb-1">
                    Calendar / Booking Link
                  </label>
                  <input
                    id="offer-booking"
                    type="url"
                    value={offerBookingLink}
                    onChange={(e) => setOfferBookingLink(e.target.value)}
                    placeholder="https://cal.com/your-name/15min"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                {offerSavedMsg && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-emerald-800">
                    {offerSavedMsg}
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={savingOffer}
                    className="min-h-[44px] px-6 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-60"
                  >
                    {savingOffer ? 'Saving...' : 'Save Offer Profile'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* 5. BILLING & PAYPAL */}
          {activeTab === 'billing' && (
            <BillingView userProfile={userProfile} userPayments={userPayments} />
          )}

          {/* 6. ADMIN & SEO */}
          {activeTab === 'admin' && isAdmin && (
            <AdminPanelView
              seoSettings={seoSettings}
              onOpenFirebaseConfig={onOpenFirebaseConfig}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Thumb-Zone Tab Bar (56px high, keeping sticky total <= 15% mobile viewport) */}
      <nav
        aria-label="Workspace navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-flow-col auto-cols-fr h-14"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                active ? 'text-blue-700' : 'text-slate-500'
              }`}
            >
              {item.icon}
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Multi-Channel AI Pitch Drawer */}
      <PitchStudioDrawer
        lead={selectedLead}
        offerProfile={offerProfile}
        isLocked={isLocked}
        onClose={() => setSelectedLeadId(null)}
        onSavePitches={handleSavePitches}
        onRequireUpgrade={() => {
          setSelectedLeadId(null);
          setActiveTab('billing');
        }}
      />
    </div>
  );
};
