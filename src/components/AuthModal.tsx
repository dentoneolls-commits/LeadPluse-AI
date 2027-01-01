import React, { useState } from 'react';
import { X, ArrowRight, KeyRound, ShieldCheck } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../supabase';
import {
  activateLocalTrialFallback,
  getSavedLocalTrialSession,
  normalizeEmailAddress,
  provisionSupabaseUserProfile,
  TRIAL_CREDITS,
  TRIAL_DURATION_MS,
} from '../utils/trialGuard';
import type { UserProfile } from '../types';

interface AuthModalProps {
  open: boolean;
  initialMode: 'signup' | 'login';
  onClose: () => void;
  onSessionReady: (profile: UserProfile) => void;
}

function isSignupFallbackCondition(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('rate limit') ||
    lower.includes('rate_limit') ||
    lower.includes('over_email_send_rate_limit') ||
    lower.includes('email rate limit') ||
    lower.includes('too many requests') ||
    lower.includes('confirm') ||
    lower.includes('smtp') ||
    lower.includes('sending email') ||
    lower.includes('disabled')
  );
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode,
  onClose,
  onSessionReady,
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

  const enterFallbackTrialSession = async (enteredEmail: string, enteredBusiness: string) => {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data: anonData, error: anonError } = await supabase.auth.signInAnonymously({
          options: {
            data: {
              email: enteredEmail,
              business_name: enteredBusiness || undefined,
            },
          },
        });
        if (!anonError && anonData?.user) {
          const profile = await provisionSupabaseUserProfile(
            anonData.user,
            enteredEmail,
            enteredBusiness
          );
          onSessionReady(profile);
          onClose();
          return;
        }
      } catch {
        // Anonymous auth may be disabled; seamlessly use local browser trial session below
      }
    }

    const fallbackProfile = await activateLocalTrialFallback(enteredEmail, enteredBusiness);
    onSessionReady(fallbackProfile);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your work email address.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'reset') {
        if (!isSupabaseConfigured || !supabase) {
          throw new Error('Password reset requires Supabase Auth to be configured by the site owner.');
        }
        const defaultAppUrl = import.meta.env.VITE_APP_URL || 'https://example.com';
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
          redirectTo: typeof window !== 'undefined' ? window.location.origin : defaultAppUrl,
        });
        if (resetErr) {
          throw new Error(resetErr.message);
        }
        setNotice('Password reset link sent to your email address.');
        return;
      }

      if (!isSupabaseConfigured || !supabase) {
        if (mode === 'login') {
          const localTrial = getSavedLocalTrialSession();
          if (
            localTrial &&
            normalizeEmailAddress(localTrial.email) === normalizeEmailAddress(trimmedEmail)
          ) {
            onSessionReady(localTrial);
            onClose();
            return;
          }
        }
        await enterFallbackTrialSession(trimmedEmail, businessName);
        return;
      }

      if (mode === 'login') {
        const { data, error: loginErr } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

        if (!loginErr && data.user) {
          const profile = await provisionSupabaseUserProfile(data.user, trimmedEmail);
          onSessionReady(profile);
          onClose();
          return;
        }

        // If the user originally entered via pending-confirmation / rate-limit local trial,
        // let them resume that saved trial seamlessly instead of trapping them behind "Email not confirmed".
        if (loginErr && loginErr.message.toLowerCase().includes('not confirmed')) {
          const localTrial = getSavedLocalTrialSession();
          if (
            localTrial &&
            normalizeEmailAddress(localTrial.email) === normalizeEmailAddress(trimmedEmail)
          ) {
            onSessionReady(localTrial);
            onClose();
            return;
          }
          await enterFallbackTrialSession(trimmedEmail, businessName);
          return;
        }

        throw new Error(loginErr?.message || 'Invalid email or password.');
      }

      // Signup mode (24-Hour Free Trial)
      const now = new Date();
      const trialStartsAt = now.toISOString();
      const trialEndsAt = new Date(now.getTime() + TRIAL_DURATION_MS).toISOString();

      const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: {
            business_name: businessName.trim() || undefined,
            trial_starts_at: trialStartsAt,
            trial_ends_at: trialEndsAt,
            subscription_status: 'trial',
            credits_remaining: TRIAL_CREDITS,
          },
        },
      });

      if (!signUpErr && signUpData.user && signUpData.session) {
        const profile = await provisionSupabaseUserProfile(
          signUpData.user,
          trimmedEmail,
          businessName
        );
        onSessionReady(profile);
        onClose();
        return;
      }

      if (signUpErr) {
        const lower = signUpErr.message.toLowerCase();

        // If already registered, smoothly try signing them in with the entered password
        if (lower.includes('already registered') || lower.includes('already exists')) {
          const { data: loginData, error: loginErr } = await supabase.auth.signInWithPassword({
            email: trimmedEmail,
            password,
          });
          if (!loginErr && loginData.user) {
            const profile = await provisionSupabaseUserProfile(loginData.user, trimmedEmail);
            onSessionReady(profile);
            onClose();
            return;
          }
          if (loginErr && loginErr.message.toLowerCase().includes('not confirmed')) {
            await enterFallbackTrialSession(trimmedEmail, businessName);
            return;
          }
          throw new Error('This email is already registered. Switch to Sign In or check your password.');
        }

        // Graceful fallback on Supabase email rate limit exceeded or confirmation/email throttling
        if (isSignupFallbackCondition(signUpErr.message)) {
          await enterFallbackTrialSession(trimmedEmail, businessName);
          return;
        }

        // For any unexpected transient auth issue during trial signup, fall back cleanly if email/password look valid
        if (password.length >= 6 && trimmedEmail.includes('@')) {
          await enterFallbackTrialSession(trimmedEmail, businessName);
          return;
        }

        throw new Error(signUpErr.message);
      }

      // signUp succeeded without a live session (email confirmation pending) -> immediate fallback entry
      await enterFallbackTrialSession(trimmedEmail, businessName);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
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
                ? 'Start Your 24-Hour Free Trial'
                : mode === 'login'
                ? 'Sign In to VeloLead'
                : 'Reset Password'}
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              {mode === 'signup'
                ? '24 hours full access · 25 lead credits · Instant entry'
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

        <div className="p-6 space-y-4">
          {mode !== 'reset' && (
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => {
                  setMode('signup');
                  setError('');
                  setNotice('');
                }}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                  mode === 'signup'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Start Free Trial
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => {
                  setMode('login');
                  setError('');
                  setNotice('');
                }}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Returning User Login
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-business" className="block text-xs font-semibold text-slate-700 mb-1">
                  Business / Agency Name (Optional)
                </label>
                <input
                  id="auth-business"
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Example Company"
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
                placeholder="user@example.com"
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

            {mode === 'signup' && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-start gap-2.5 text-xs text-slate-600">
                <ShieldCheck className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
                <span>
                  Your 24-hour free trial with 25 enrichment credits starts immediately with zero card required.
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[46px] rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                'Starting Workspace...'
              ) : mode === 'signup' ? (
                <>
                  Start 24-Hour Free Trial
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : mode === 'login' ? (
                <>
                  Sign In to VeloLead
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  Send Reset Link
                </>
              )}
            </button>
          </form>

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

          {mode === 'reset' && (
            <div className="pt-2 border-t border-slate-100 text-xs text-slate-600">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setNotice('');
                }}
                className="font-semibold text-blue-700 hover:underline"
              >
                ← Back to Sign In
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
