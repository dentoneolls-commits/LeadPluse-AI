import { initializeApp, getApps, deleteApp } from 'firebase/app';
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
} from 'firebase/firestore';

const STORAGE_KEY = 'leadpulse_firebase_config_v1';

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
};

function getEnvConfig() {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  const storageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET;
  const messagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID;
  const appId = import.meta.env.VITE_FIREBASE_APP_ID;
  const measurementId = import.meta.env.VITE_FIREBASE_MEASUREMENT_ID;

  if (apiKey && projectId && appId) {
    return {
      apiKey,
      authDomain: authDomain || `${projectId}.firebaseapp.com`,
      projectId,
      storageBucket: storageBucket || `${projectId}.firebasestorage.app`,
      messagingSenderId: messagingSenderId || '',
      appId,
      ...(measurementId ? { measurementId } : {}),
    };
  }
  return null;
}

export function getSavedCustomFirebaseConfig() {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.apiKey && parsed.projectId && parsed.appId) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function parseFirebaseConfigInput(rawInput) {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    throw new Error('Please paste your firebaseConfig object.');
  }

  // Extract the object literal body if the user pasted `const firebaseConfig = { ... };`
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('Could not find a valid { ... } firebaseConfig object.');
  }
  let body = trimmed.slice(firstBrace, lastBrace + 1);

  // Try strict JSON first
  try {
    const direct = JSON.parse(body);
    return normalizeConfig(direct);
  } catch {
    // Convert JS object literal (unquoted keys, single quotes, trailing commas) safely
    const normalized = body
      .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
      .replace(/([{,]\s*)([a-zA-Z0-9_]+)\s*:/g, '$1"$2":')
      .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, '"$1"')
      .replace(/,\s*([}\]])/g, '$1');
    const parsed = JSON.parse(normalized);
    return normalizeConfig(parsed);
  }
}

function normalizeConfig(obj) {
  if (!obj || typeof obj !== 'object') {
    throw new Error('Invalid Firebase configuration object.');
  }
  const required = ['apiKey', 'projectId', 'appId'];
  for (const key of required) {
    if (!obj[key] || typeof obj[key] !== 'string') {
      throw new Error(`Missing required field "${key}" in firebaseConfig.`);
    }
  }
  return {
    apiKey: obj.apiKey.trim(),
    authDomain: (obj.authDomain || `${obj.projectId}.firebaseapp.com`).trim(),
    projectId: obj.projectId.trim(),
    storageBucket: (obj.storageBucket || `${obj.projectId}.firebasestorage.app`).trim(),
    messagingSenderId: (obj.messagingSenderId || '').trim(),
    appId: obj.appId.trim(),
    ...(obj.measurementId ? { measurementId: String(obj.measurementId).trim() } : {}),
  };
}

let cachedApp = null;
let cachedAuth = null;
let cachedDb = null;
let activeSource = 'unconfigured';

export function getActiveFirebaseConfig() {
  const envCfg = getEnvConfig();
  if (envCfg) {
    activeSource = 'env';
    return envCfg;
  }
  const customCfg = getSavedCustomFirebaseConfig();
  if (customCfg) {
    activeSource = 'custom';
    return customCfg;
  }
  activeSource = 'unconfigured';
  return null;
}

export function getActiveFirebaseConfigSource() {
  getActiveFirebaseConfig();
  return activeSource;
}

export function isFirebaseConfigured() {
  return Boolean(getActiveFirebaseConfig());
}

export function initFirebaseServices() {
  const cfg = getActiveFirebaseConfig();
  if (!cfg) {
    return { app: null, auth: null, db: null, configured: false };
  }

  if (cachedApp && cachedAuth && cachedDb) {
    return { app: cachedApp, auth: cachedAuth, db: cachedDb, configured: true };
  }

  const existing = getApps();
  cachedApp = existing.length ? existing[0] : initializeApp(cfg);
  cachedAuth = getAuth(cachedApp);
  setPersistence(cachedAuth, browserLocalPersistence).catch((err) => {
    console.warn('Could not enable local persistence:', err);
  });
  cachedDb = getFirestore(cachedApp);

  // Connection sanity check
  getDocFromServer(doc(cachedDb, 'settings', 'seo')).catch((error) => {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore appears offline or unreachable with current Firebase config.');
    }
  });

  return { app: cachedApp, auth: cachedAuth, db: cachedDb, configured: true };
}

export async function saveCustomFirebaseConfig(rawInputOrObj) {
  const cfg =
    typeof rawInputOrObj === 'string'
      ? parseFirebaseConfigInput(rawInputOrObj)
      : normalizeConfig(rawInputOrObj);

  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  }

  if (cachedApp) {
    try {
      await deleteApp(cachedApp);
    } catch {
      // ignore cleanup error
    }
  }
  cachedApp = null;
  cachedAuth = null;
  cachedDb = null;

  return initFirebaseServices();
}

export async function clearCustomFirebaseConfig() {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  if (cachedApp) {
    try {
      await deleteApp(cachedApp);
    } catch {
      // ignore
    }
  }
  cachedApp = null;
  cachedAuth = null;
  cachedDb = null;
}

export function handleFirestoreError(error, operationType, path) {
  const currentUser = cachedAuth?.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
    },
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  return new Error(errInfo.error);
}

// Initialize immediately on module import if env or saved config exists
initFirebaseServices();
