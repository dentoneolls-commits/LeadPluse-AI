/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from './supabase';
import {
  clearLocalTrialSession,
  getSavedLocalTrialSession,
  provisionSupabaseUserProfile,
} from './utils/trialGuard';
import { loadSeoSettings, loadWorkspaceData } from './utils/veloLeadStore';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { LandingPage } from './components/LandingPage';
import { Dashboard } from './components/Dashboard';
import { AuthModal } from './components/AuthModal';
import { PWAInstallModal } from './components/PWAInstallModal';
import type {
  EnrichedLead,
  OfferProfile,
  PaymentSubmission,
  SeoSettings,
  UserProfile,
} from './types';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [offerProfile, setOfferProfile] = useState<OfferProfile | null>(null);
  const [leads, setLeads] = useState<EnrichedLead[]>([]);
  const [userPayments, setUserPayments] = useState<PaymentSubmission[]>([]);
  const [seoSettings, setSeoSettings] = useState<SeoSettings>({
    googleSiteVerification: import.meta.env.VITE_GOOGLE_SITE_VERIFICATION || '',
    canonicalDomain: import.meta.env.VITE_APP_URL || 'https://example.com',
  });

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signup' | 'login'>('signup');
  const [pwaModalOpen, setPwaModalOpen] = useState(false);

  const { isInstallable, isInstalled, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  useEffect(() => {
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical && typeof window !== 'undefined') {
      canonical.setAttribute(
        'href',
        seoSettings.canonicalDomain
          ? `${seoSettings.canonicalDomain.replace(/\/+$/, '')}${window.location.pathname}`
          : window.location.origin + window.location.pathname
      );
    }
  }, [seoSettings.canonicalDomain]);

  useEffect(() => {
    const code = seoSettings.googleSiteVerification?.trim();
    if (!code) return;
    let meta = document.querySelector('meta[name="google-site-verification"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'google-site-verification');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', code);
  }, [seoSettings.googleSiteVerification]);

  // Restore Supabase session or local browser trial session cleanly on load
  useEffect(() => {
    let active = true;

    loadSeoSettings().then((loadedSeo) => {
      if (active) setSeoSettings(loadedSeo);
    });

    if (!isSupabaseConfigured || !supabase) {
      const localTrial = getSavedLocalTrialSession();
      if (active && localTrial) {
        setUserProfile(localTrial);
      }
      if (active) setAuthReady(true);
      return () => {
        active = false;
      };
    }

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      const user = data.session?.user ?? null;
      if (user) {
        const profile = await provisionSupabaseUserProfile(user);
        if (active) setUserProfile(profile);
      } else {
        const localTrial = getSavedLocalTrialSession();
        if (active && localTrial) {
          setUserProfile(localTrial);
        }
      }
      if (active) setAuthReady(true);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!active) return;
        const user = session?.user ?? null;
        if (user) {
          const profile = await provisionSupabaseUserProfile(user);
          if (active) setUserProfile(profile);
        } else if (event === 'SIGNED_OUT') {
          setUserProfile(null);
          setOfferProfile(null);
          setLeads([]);
          setUserPayments([]);
        }
        if (active) setAuthReady(true);
      }
    );

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  // Load workspace CRM leads, offer profile, and payments whenever userProfile changes
  useEffect(() => {
    if (!userProfile?.uid) return;
    let active = true;
    loadWorkspaceData(
      userProfile.uid,
      userProfile.businessName,
      userProfile.authMode
    ).then((data) => {
      if (!active) return;
      setLeads(data.leads);
      setOfferProfile(data.offerProfile);
      setUserPayments(data.payments);
    });
    return () => {
      active = false;
    };
  }, [userProfile?.uid]);

  const handleLogout = async () => {
    try {
      if (isSupabaseConfigured && supabase) {
        await supabase.auth.signOut();
      }
    } catch {
      // ignore signOut errors on local trial sessions
    }
    clearLocalTrialSession();
    setUserProfile(null);
    setOfferProfile(null);
    setLeads([]);
    setUserPayments([]);
  };

  return (
    <>
      {!isOnline && (
        <div className="fixed bottom-16 lg:bottom-4 left-4 z-50 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
          Offline Mode — Showing cached workspace data
        </div>
      )}

      {userProfile ? (
        <Dashboard
          userProfile={userProfile}
          leads={leads}
          offerProfile={offerProfile}
          userPayments={userPayments}
          seoSettings={seoSettings}
          isInstalled={isInstalled}
          onOpenInstallModal={() => setPwaModalOpen(true)}
          onProfileChange={setUserProfile}
          onLeadsChange={setLeads}
          onOfferProfileChange={setOfferProfile}
          onPaymentsChange={setUserPayments}
          onSeoUpdated={setSeoSettings}
          onLogout={handleLogout}
        />
      ) : (
        <LandingPage
          onStartTrial={() => {
            setAuthMode('signup');
            setAuthModalOpen(true);
          }}
          onSignIn={() => {
            setAuthMode('login');
            setAuthModalOpen(true);
          }}
          onOpenInstallModal={() => setPwaModalOpen(true)}
          isInstalled={isInstalled}
        />
      )}

      {authReady && (
        <AuthModal
          open={authModalOpen}
          initialMode={authMode}
          onClose={() => setAuthModalOpen(false)}
          onSessionReady={(profile) => setUserProfile(profile)}
        />
      )}

      <PWAInstallModal
        open={pwaModalOpen}
        onClose={() => setPwaModalOpen(false)}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        onInstallClick={install}
      />
    </>
  );
}
