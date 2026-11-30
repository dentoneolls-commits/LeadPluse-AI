/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  initFirebaseServices,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { LandingPage } from './components/LandingPage';
import { Dashboard } from './components/Dashboard';
import { AuthModal } from './components/AuthModal';
import { FirebaseConfigModal } from './components/FirebaseConfigModal';
import { PWAInstallModal } from './components/PWAInstallModal';
import type {
  EnrichedLead,
  OfferProfile,
  PaymentSubmission,
  SeoSettings,
  UserProfile,
} from './types';

export default function App() {
  const [firebaseTick, setFirebaseTick] = useState(0);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [offerProfile, setOfferProfile] = useState<OfferProfile | null>(null);
  const [leads, setLeads] = useState<EnrichedLead[]>([]);
  const [userPayments, setUserPayments] = useState<PaymentSubmission[]>([]);
  const [seoSettings, setSeoSettings] = useState<SeoSettings>({
    googleSiteVerification: 'ZUUd5e-XCyNfSoGddmdyZ2jhKIJxr1fKt9aVWX_qN9k',
    canonicalDomain: '',
  });

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signup' | 'login'>('signup');
  const [firebaseModalOpen, setFirebaseModalOpen] = useState(false);
  const [pwaModalOpen, setPwaModalOpen] = useState(false);

  const { isInstallable, isInstalled, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  // Keep canonical link aligned to live origin on client
  useEffect(() => {
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical && typeof window !== 'undefined') {
      canonical.setAttribute('href', window.location.origin + window.location.pathname);
    }
  }, []);

  // Dynamically update Google Search Console verification tag when settings/seo updates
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

  // Listen to Firebase Auth & SEO settings
  useEffect(() => {
    const { auth, db, configured } = initFirebaseServices();
    if (!configured || !auth || !db) {
      setAuthReady(true);
      setFirebaseUser(null);
      setUserProfile(null);
      return;
    }

    const unsubSeo = onSnapshot(
      doc(db, 'settings', 'seo'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as SeoSettings;
          setSeoSettings({
            googleSiteVerification:
              data.googleSiteVerification || 'ZUUd5e-XCyNfSoGddmdyZ2jhKIJxr1fKt9aVWX_qN9k',
            canonicalDomain: data.canonicalDomain || '',
            updatedAt: data.updatedAt,
          });
        }
      },
      () => {
        // Ignore silent read restrictions if rules block unauthenticated reads
      }
    );

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setUserProfile(null);
        setOfferProfile(null);
        setLeads([]);
        setUserPayments([]);
      }
    });

    return () => {
      unsubSeo();
      unsubAuth();
    };
  }, [firebaseTick]);

  // Sync user document, offer profile, leads, and user payments in real time
  useEffect(() => {
    const { db } = initFirebaseServices();
    if (!db || !firebaseUser) return;

    const uid = firebaseUser.uid;

    const unsubUser = onSnapshot(
      doc(db, 'users', uid),
      async (snap) => {
        if (snap.exists()) {
          setUserProfile(snap.data() as UserProfile);
        } else {
          // Initialize trial profile if missing (e.g. first login after manual creation)
          const now = new Date();
          const trialEnds = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
          const email = firebaseUser.email || '';
          const fallbackProfile: UserProfile = {
            uid,
            email,
            businessName: email.split('@')[0] || 'My Team',
            trial_starts_at: now.toISOString(),
            trial_ends_at: trialEnds.toISOString(),
            subscription_status: 'trial',
            subscription_expires_at: null,
            credits_remaining: 25,
            role: email.toLowerCase() === 'dentoneolls@gmail.com' ? 'admin' : 'user',
            createdAt: now.toISOString(),
          };
          try {
            await setDoc(doc(db, 'users', uid), fallbackProfile);
            setUserProfile(fallbackProfile);
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
          }
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      }
    );

    const unsubOffer = onSnapshot(
      doc(db, 'offer_profiles', uid),
      (snap) => {
        if (snap.exists()) {
          setOfferProfile(snap.data() as OfferProfile);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `offer_profiles/${uid}`);
      }
    );

    const leadsQuery = query(
      collection(db, 'enriched_leads'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc')
    );
    const unsubLeads = onSnapshot(
      leadsQuery,
      (snap) => {
        setLeads(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<EnrichedLead, 'id'>),
          }))
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'enriched_leads');
      }
    );

    const paymentsQuery = query(
      collection(db, 'payments'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc')
    );
    const unsubPayments = onSnapshot(
      paymentsQuery,
      (snap) => {
        setUserPayments(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<PaymentSubmission, 'id'>),
          }))
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'payments');
      }
    );

    return () => {
      unsubUser();
      unsubOffer();
      unsubLeads();
      unsubPayments();
    };
  }, [firebaseUser, firebaseTick]);

  return (
    <>
      {!isOnline && (
        <div className="fixed bottom-16 lg:bottom-4 left-4 z-50 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
          Offline Mode — Showing cached workspace data
        </div>
      )}

      {firebaseUser && userProfile ? (
        <Dashboard
          userProfile={userProfile}
          leads={leads}
          offerProfile={offerProfile}
          userPayments={userPayments}
          seoSettings={seoSettings}
          isInstalled={isInstalled}
          onOpenInstallModal={() => setPwaModalOpen(true)}
          onOpenFirebaseConfig={() => setFirebaseModalOpen(true)}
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
          onOpenFirebaseConfig={() => setFirebaseModalOpen(true)}
        />
      )}

      <FirebaseConfigModal
        open={firebaseModalOpen}
        onClose={() => setFirebaseModalOpen(false)}
        onConfigured={() => setFirebaseTick((t) => t + 1)}
      />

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
