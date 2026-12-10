import type { User } from 'firebase/auth';
import { doc, getDoc, writeBatch, type Firestore } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../firebase';
import type { UserProfile } from '../types';

export const TRIAL_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours
export const TRIAL_CREDITS = 25;

/**
 * Normalizes email addresses to block +alias and Gmail dot-trick abuse.
 * e.g. "J.Doe+trial1@gmail.com" -> "jdoe@gmail.com"
 *      "alice+spam@googlemail.com" -> "alice@gmail.com"
 *      "bob+test@company.com" -> "bob@company.com"
 */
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
  // Fallback deterministic FNV-1a hex if SubtleCrypto unavailable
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
    ctx.fillText('LeadPulse-FP-2026', 14, 10);
    return canvas.toDataURL().slice(-64);
  } catch {
    return 'canvas-err';
  }
}

function getWebGLSignal(): string {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl') ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (!gl) return 'no-webgl';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return String(gl.getParameter(gl.RENDERER) || 'webgl');
    return `${gl.getParameter(ext.UNMASKED_VENDOR_WEBGL)}|${gl.getParameter(
      ext.UNMASKED_RENDERER_WEBGL
    )}`;
  } catch {
    return 'webgl-err';
  }
}

/**
 * Computes a deterministic device/browser fingerprint without storing trial state in localStorage.
 */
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
    getWebGLSignal(),
  ].join('||');

  return sha256Hex(traits);
}

const inFlightProvisioning = new Map<string, Promise<UserProfile>>();

/**
 * Verifies Google Sign-In + normalized email + device fingerprint in Firestore before starting a 24h trial.
 * Never reads or writes trial timestamps to localStorage.
 */
export async function provisionTrialWithAbuseCheck(
  db: Firestore,
  user: User,
  businessNameOverride?: string
): Promise<UserProfile> {
  const existingPromise = inFlightProvisioning.get(user.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const runPromise = runProvisionTrialWithAbuseCheck(db, user, businessNameOverride);
  inFlightProvisioning.set(user.uid, runPromise);
  try {
    return await runPromise;
  } finally {
    inFlightProvisioning.delete(user.uid);
  }
}

async function runProvisionTrialWithAbuseCheck(
  db: Firestore,
  user: User,
  businessNameOverride?: string
): Promise<UserProfile> {
  const userRef = doc(db, 'users', user.uid);

  let existingUserSnap;
  try {
    existingUserSnap = await getDoc(userRef);
  } catch (err) {
    throw handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
  }

  if (existingUserSnap.exists()) {
    return existingUserSnap.data() as UserProfile;
  }

  const rawEmail = user.email || '';
  const normalizedEmail = normalizeEmailAddress(rawEmail);
  const emailHash = await sha256Hex(normalizedEmail);
  const deviceFingerprint = await getDeviceFingerprint();

  const emailClaimRef = doc(db, 'trial_claims_email', emailHash);
  const deviceClaimRef = doc(db, 'trial_claims_device', deviceFingerprint);

  let emailClaimSnap;
  let deviceClaimSnap;
  try {
    [emailClaimSnap, deviceClaimSnap] = await Promise.all([
      getDoc(emailClaimRef),
      getDoc(deviceClaimRef),
    ]);
  } catch (err) {
    throw handleFirestoreError(err, OperationType.GET, 'trial_claims');
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const cleanBusiness =
    businessNameOverride?.trim() ||
    user.displayName?.trim() ||
    rawEmail.split('@')[0] ||
    'My Team';
  const isOwnerAdmin = rawEmail.toLowerCase() === 'dentoneolls@gmail.com';

  const existingEmailClaim = emailClaimSnap.exists() ? emailClaimSnap.data() : null;
  const existingDeviceClaim = deviceClaimSnap.exists() ? deviceClaimSnap.data() : null;

  const isDuplicateEmail =
    Boolean(existingEmailClaim) && existingEmailClaim?.uid !== user.uid;
  const isDuplicateDevice =
    Boolean(existingDeviceClaim) && existingDeviceClaim?.uid !== user.uid;

  if (isDuplicateEmail || isDuplicateDevice) {
    const priorStart =
      existingEmailClaim?.trial_starts_at ||
      existingDeviceClaim?.trial_starts_at ||
      nowIso;
    const blockedReason = isDuplicateEmail
      ? 'A 24-hour free trial has already been used for this normalized email address.'
      : 'A 24-hour free trial has already been claimed on this device.';

    const blockedProfile: UserProfile = {
      uid: user.uid,
      email: rawEmail,
      normalizedEmail,
      deviceFingerprint,
      businessName: cleanBusiness,
      trial_starts_at: priorStart,
      trial_ends_at: priorStart,
      subscription_status: 'expired',
      subscription_expires_at: null,
      credits_remaining: 0,
      trial_blocked_reason: blockedReason,
      role: isOwnerAdmin ? 'admin' : 'user',
      createdAt: nowIso,
    };

    const batch = writeBatch(db);
    batch.set(userRef, blockedProfile);
    batch.set(doc(db, 'offer_profiles', user.uid), {
      uid: user.uid,
      companyName: cleanBusiness,
      offerDescription: 'Done-for-you B2B client acquisition and conversion optimization',
      targetResult: '15+ qualified sales calls in 60 days',
      caseStudyProof: 'Helped a B2B client add $45k in new pipeline inside 45 days',
      bookingLink: 'https://cal.com/your-team/intro',
      updatedAt: nowIso,
    });
    try {
      await batch.commit();
    } catch (err) {
      throw handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    }
    return blockedProfile;
  }

  const trialEndsIso = new Date(now.getTime() + TRIAL_DURATION_MS).toISOString();
  const newProfile: UserProfile = {
    uid: user.uid,
    email: rawEmail,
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
    createdAt: nowIso,
  };

  const batch = writeBatch(db);
  batch.set(userRef, newProfile);
  batch.set(doc(db, 'offer_profiles', user.uid), {
    uid: user.uid,
    companyName: cleanBusiness,
    offerDescription: 'Done-for-you B2B client acquisition and conversion optimization',
    targetResult: '15+ qualified sales calls in 60 days',
    caseStudyProof: 'Helped a B2B client add $45k in new pipeline inside 45 days',
    bookingLink: 'https://cal.com/your-team/intro',
    updatedAt: nowIso,
  });
  batch.set(emailClaimRef, {
    uid: user.uid,
    normalizedEmail,
    originalEmail: rawEmail,
    deviceFingerprint,
    trial_starts_at: nowIso,
    trial_ends_at: trialEndsIso,
  });
  batch.set(deviceClaimRef, {
    uid: user.uid,
    normalizedEmail,
    deviceFingerprint,
    trial_starts_at: nowIso,
    trial_ends_at: trialEndsIso,
  });

  try {
    await batch.commit();
  } catch (err) {
    throw handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }

  return newProfile;
}
