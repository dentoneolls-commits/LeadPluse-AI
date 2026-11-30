import React, { useState } from 'react';
import { X, ArrowRight, Database, KeyRound } from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { initFirebaseServices, handleFirestoreError, OperationType } from '../firebase';

interface AuthModalProps {
  open: boolean;
  initialMode: 'signup' | 'login';
  onClose: () => void;
  onOpenFirebaseConfig: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode,
  onClose,
  onOpenFirebaseConfig,
}) => {
  const [mode, setMode] = useState<'signup' | 'login' | 'reset'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  React.useEffect(() => {
    setMode(initialMode);
    setError('');
    setNotice('');
  }, [initialMode, open]);

  if (!open) return null;

  const { auth, db, configured } = initFirebaseServices();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!configured || !auth || !db) {
      setError('Connect your Firebase configuration first before signing in.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        setNotice('Password reset link sent to your email address.');
        setLoading(false);
        return;
      }

      if (mode === 'signup') {
        const cleanEmail = email.trim();
        const cleanBusiness = businessName.trim() || 'My Growth Team';
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        const now = new Date();
        const trialEnds = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
        const isOwnerAdmin = cleanEmail.toLowerCase() === 'dentoneolls@gmail.com';

        try {
          await setDoc(doc(db, 'users', cred.user.uid), {
            uid: cred.user.uid,
            email: cleanEmail,
            businessName: cleanBusiness,
            trial_starts_at: now.toISOString(),
            trial_ends_at: trialEnds.toISOString(),
            subscription_status: 'trial',
            subscription_expires_at: null,
            credits_remaining: 25,
            role: isOwnerAdmin ? 'admin' : 'user',
            createdAt: now.toISOString(),
          });

          await setDoc(doc(db, 'offer_profiles', cred.user.uid), {
            uid: cred.user.uid,
            companyName: cleanBusiness,
            offerDescription: 'Done-for-you B2B client acquisition and conversion optimization',
            targetResult: '15+ qualified sales calls in 60 days',
            caseStudyProof: 'Helped a B2B client add $45k in new pipeline inside 45 days',
            bookingLink: 'https://cal.com/your-team/intro',
            updatedAt: now.toISOString(),
          });
        } catch (fsErr) {
          throw handleFirestoreError(fsErr, OperationType.WRITE, `users/${cred.user.uid}`);
        }

        onClose();
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        onClose();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      setError(msg.replace('Firebase: ', '').replace(/\(auth\/.*\)\.?/, '').trim() || msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 sm:hidden" />

        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-200">
          <div>
            <h3 id="auth-modal-title" className="text-lg font-bold text-slate-900">
              {mode === 'signup'
                ? 'Start Your 1-Week Free Trial'
                : mode === 'login'
                ? 'Sign In to LeadPulse AI'
                : 'Reset Password'}
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              {mode === 'signup'
                ? '7 days free · 25 lead enrichment credits · No card required'
                : mode === 'login'
                ? 'Access your saved prospects, AI pitches, and CRM pipeline'
                : 'Enter your email to receive a password reset link'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
            aria-label="Close authentication modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {!configured && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 flex items-center justify-between gap-3">
              <span>Firebase is not configured yet. Paste your config to enable Auth & Firestore sync.</span>
              <button
                type="button"
                onClick={onOpenFirebaseConfig}
                className="px-3 py-1.5 rounded-lg bg-amber-900 text-white font-semibold whitespace-nowrap shrink-0 flex items-center gap-1"
              >
                <Database className="w-3.5 h-3.5" />
                Connect
              </button>
            </div>
          )}

          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-business" className="block text-xs font-semibold text-slate-700 mb-1">
                Business / Agency Name
              </label>
              <input
                id="auth-business"
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Apex Revenue Partners"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 mb-1">
              Work Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="founder@company.com"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          {mode !== 'reset' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700">
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setError('');
                      setNotice('');
                    }}
                    className="text-xs font-medium text-blue-700 hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-800">
              {error}
            </div>
          )}

          {notice && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
              {notice}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[46px] rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
          >
            {loading ? (
              'Processing...'
            ) : mode === 'signup' ? (
              <>
                Activate 7-Day Free Trial
                <ArrowRight className="w-4 h-4" />
              </>
            ) : mode === 'login' ? (
              <>
                Sign In
                <ArrowRight className="w-4 h-4" />
              </>
            ) : (
              <>
                <KeyRound className="w-4 h-4" />
                Send Reset Link
              </>
            )}
          </button>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            {mode === 'signup' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className="font-semibold text-blue-700 hover:underline"
              >
                Already have an account? Sign In
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError('');
                }}
                className="font-semibold text-blue-700 hover:underline"
              >
                New here? Start 1-Week Free Trial
              </button>
            )}

            <button
              type="button"
              onClick={onOpenFirebaseConfig}
              className="text-slate-500 hover:text-slate-800 underline"
            >
              Firebase Config
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
