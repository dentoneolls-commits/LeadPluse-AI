import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../supabase';
import type { UserProfile } from '../types';

export const TRIAL_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours
export const TRIAL_CREDITS = 25;

const LOCAL_TRIAL_SESSION_KEY = 'velolead_local_trial_session_v1';

export function normalizeEmailAddress(rawEmail: string): string {
  const trimmed = rawEmail.trim().toLowerCase();
  const atIndex = trimmed.lastIndexOf('@');
  if (atIndex <= 0) return trimmed;

  let local = trimmed.slice(0, atIndex);
  let domain = trimmed.slice(atIndex + 1);

  if (domain === 'googlemail.com') {
    domain = 'gmail.com';
  }

  const plusIdx = local.indexOf('+');
  if (plusIdx !== -1) {
    local = local.slice(0, plusIdx);
  }

  if (domain === 'gmail.com') {
    local = local.replace(/\./g, '');
  }

  return `${local}@${domain}`;
}

export async function sha256Hex(input: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const bytes = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function getCanvasSignal(): string {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 48;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'no-canvas';
    ctx.textBaseline = 'top';
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(10, 6, 80, 18);
    ctx.fillStyle = '#1D4ED8';
    ctx.fillText('VeloLead-FP-2026', 14, 10);
    return canvas.toDataURL().slice(-64);
  } catch {
    return 'canvas-err';
  }
}

export async function getDeviceFingerprint(): Promise<string> {
  if (typeof window === 'undefined') return 'server';
  const nav = window.navigator as Navigator & { deviceMemory?: number };
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  const traits = [
    nav.userAgent || '',
    nav.language || '',
    Array.isArray(nav.languages) ? nav.languages.join(',') : '',
    `${window.screen?.width || 0}x${window.screen?.height || 0}x${window.screen?.colorDepth || 0}`,
    String(window.devicePixelRatio || 1),
    tz,
    String(nav.hardwareConcurrency || 0),
    String(nav.deviceMemory || 0),
    String(nav.maxTouchPoints || 0),
    getCanvasSignal(),
  ].join('||');

  return sha256Hex(traits);
}

export function getSavedLocalTrialSession(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_TRIAL_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    if (!parsed?.uid || !parsed?.trial_ends_at) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveLocalTrialSession(profile: UserProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_TRIAL_SESSION_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

export function clearLocalTrialSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LOCAL_TRIAL_SESSION_KEY);
  } catch {
    // ignore
  }
}

export async function buildTrialProfile(
  uid: string,
  email: string,
  businessName?: string,
  authMode: UserProfile['authMode'] = 'supabase'
): Promise<UserProfile> {
  const now = new Date();
  const nowIso = now.toISOString();
  const trialEndsIso = new Date(now.getTime() + TRIAL_DURATION_MS).toISOString();
  const cleanEmail = email.trim();
  const normalizedEmail = cleanEmail ? normalizeEmailAddress(cleanEmail) : '';
  const deviceFingerprint = await getDeviceFingerprint();
  const cleanBusiness =
    businessName?.trim() ||
    (cleanEmail.includes('@') ? cleanEmail.split('@')[0] : '') ||
    'VeloLead Workspace';
  const configuredAdminEmail = (import.meta.env.VITE_ADMIN_EMAIL || '').trim().toLowerCase();
  const isOwnerAdmin =
    Boolean(configuredAdminEmail) && cleanEmail.toLowerCase() === configuredAdminEmail;

  return {
    uid,
    email: cleanEmail || 'trial@example.com',
    normalizedEmail,
    deviceFingerprint,
    businessName: cleanBusiness,
    trial_starts_at: nowIso,
    trial_ends_at: trialEndsIso,
    subscription_status: 'trial',
    subscription_expires_at: null,
    credits_remaining: TRIAL_CREDITS,
    trial_blocked_reason: null,
    role: isOwnerAdmin ? 'admin' : 'user',
    authMode,
    createdAt: nowIso,
  };
}

/**
 * Creates a seamless 24-hour local trial profile when Supabase email rate limits,
 * pending confirmation, or disabled anonymous auth would otherwise block onboarding.
 */
export async function activateLocalTrialFallback(
  email: string,
  businessName?: string,
  supabaseAnonUid?: string
): Promise<UserProfile> {
  const existing = getSavedLocalTrialSession();
  const normalized = email.trim() ? normalizeEmailAddress(email) : '';
  if (existing && (!normalized || existing.normalizedEmail === normalized)) {
    return existing;
  }

  const emailHash = await sha256Hex(normalized || `anon-${Date.now()}`);
  const uid = supabaseAnonUid || `trial_${emailHash.slice(0, 20)}`;
  const profile = await buildTrialProfile(
    uid,
    email.trim() || 'trial@example.com',
    businessName,
    supabaseAnonUid ? 'anonymous' : 'local_trial'
  );
  saveLocalTrialSession(profile);
  return profile;
}

function mapSupabaseRowToProfile(row: Record<string, unknown>, fallbackUser: User): UserProfile {
  const email = String(row.email || fallbackUser.email || '');
  const now = new Date();
  const startIso = String(row.trial_starts_at || fallbackUser.created_at || now.toISOString());
  const endIso = String(
    row.trial_ends_at ||
      new Date(new Date(startIso).getTime() + TRIAL_DURATION_MS).toISOString()
  );
  return {
    uid: String(row.id || fallbackUser.id),
    email,
    normalizedEmail: row.normalized_email
      ? String(row.normalized_email)
      : email
      ? normalizeEmailAddress(email)
      : undefined,
    deviceFingerprint: row.device_fingerprint ? String(row.device_fingerprint) : undefined,
    businessName: String(
      row.business_name ||
        fallbackUser.user_metadata?.business_name ||
        email.split('@')[0] ||
        'VeloLead Workspace'
    ),
    trial_starts_at: startIso,
    trial_ends_at: endIso,
    subscription_status:
      (row.subscription_status as UserProfile['subscription_status']) || 'trial',
    subscription_expires_at: row.subscription_expires_at
      ? String(row.subscription_expires_at)
      : null,
    credits_remaining:
      typeof row.credits_remaining === 'number' ? row.credits_remaining : TRIAL_CREDITS,
    trial_blocked_reason: row.trial_blocked_reason ? String(row.trial_blocked_reason) : null,
    role: (() => {
      const configuredAdminEmail = (import.meta.env.VITE_ADMIN_EMAIL || '').trim().toLowerCase();
      return Boolean(configuredAdminEmail) && email.toLowerCase() === configuredAdminEmail
        ? 'admin'
        : (row.role as UserProfile['role']) || 'user';
    })(),
    authMode: fallbackUser.is_anonymous ? 'anonymous' : 'supabase',
    createdAt: row.created_at ? String(row.created_at) : startIso,
  };
}

export async function provisionSupabaseUserProfile(
  user: User,
  emailOverride?: string,
  businessNameOverride?: string
): Promise<UserProfile> {
  const resolvedEmail =
    emailOverride?.trim() ||
    user.email ||
    (typeof user.user_metadata?.email === 'string' ? user.user_metadata.email : '') ||
    'trial@example.com';
  const resolvedBusiness =
    businessNameOverride?.trim() ||
    (typeof user.user_metadata?.business_name === 'string'
      ? user.user_metadata.business_name
      : '') ||
    undefined;

  // 1. Try reading from Supabase `profiles` table if available
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (!error && data) {
        const mapped = mapSupabaseRowToProfile(data as Record<string, unknown>, user);
        saveLocalTrialSession(mapped);
        return mapped;
      }
    } catch {
      // Table may not exist yet; continue cleanly
    }
  }

  // 2. Build profile from user_metadata or fresh 24-hour trial
  const metaStart =
    typeof user.user_metadata?.trial_starts_at === 'string'
      ? user.user_metadata.trial_starts_at
      : null;
  const metaEnd =
    typeof user.user_metadata?.trial_ends_at === 'string'
      ? user.user_metadata.trial_ends_at
      : null;

  const localExisting = getSavedLocalTrialSession();
  const baseProfile =
    localExisting && localExisting.uid === user.id
      ? localExisting
      : await buildTrialProfile(
          user.id,
          resolvedEmail,
          resolvedBusiness,
          user.is_anonymous ? 'anonymous' : 'supabase'
        );

  if (metaStart && metaEnd) {
    baseProfile.trial_starts_at = metaStart;
    baseProfile.trial_ends_at = metaEnd;
  }
  if (typeof user.user_metadata?.subscription_status === 'string') {
    baseProfile.subscription_status = user.user_metadata
      .subscription_status as UserProfile['subscription_status'];
  }
  if (typeof user.user_metadata?.subscription_expires_at === 'string') {
    baseProfile.subscription_expires_at = user.user_metadata.subscription_expires_at;
  }
  if (typeof user.user_metadata?.credits_remaining === 'number') {
    baseProfile.credits_remaining = user.user_metadata.credits_remaining;
  }

  // 3. Best-effort persist to Supabase `profiles` table
  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from('profiles').upsert(
        {
          id: baseProfile.uid,
          email: baseProfile.email,
          normalized_email: baseProfile.normalizedEmail,
          device_fingerprint: baseProfile.deviceFingerprint,
          business_name: baseProfile.businessName,
          trial_starts_at: baseProfile.trial_starts_at,
          trial_ends_at: baseProfile.trial_ends_at,
          subscription_status: baseProfile.subscription_status,
          subscription_expires_at: baseProfile.subscription_expires_at,
          credits_remaining: baseProfile.credits_remaining,
          role: baseProfile.role,
          created_at: baseProfile.createdAt,
        },
        { onConflict: 'id' }
      );
    } catch {
      // Gracefully keep local + user_metadata persistence if table hasn't been created
    }
  }

  saveLocalTrialSession(baseProfile);
  return baseProfile;
}
