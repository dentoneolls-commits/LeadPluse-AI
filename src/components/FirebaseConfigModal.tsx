import React, { useState } from 'react';
import { Database, X, CheckCircle2, Trash2 } from 'lucide-react';
import {
  clearCustomFirebaseConfig,
  getActiveFirebaseConfig,
  getActiveFirebaseConfigSource,
  saveCustomFirebaseConfig,
} from '../firebase';

interface FirebaseConfigModalProps {
  open: boolean;
  onClose: () => void;
  onConfigured: () => void;
}

const SAMPLE_SNIPPET = `{
  "apiKey": "AIzaSy...",
  "authDomain": "your-project.firebaseapp.com",
  "projectId": "your-project",
  "storageBucket": "your-project.firebasestorage.app",
  "messagingSenderId": "1234567890",
  "appId": "1:1234567890:web:abc123"
}`;

export const FirebaseConfigModal: React.FC<FirebaseConfigModalProps> = ({
  open,
  onClose,
  onConfigured,
}) => {
  const existing = getActiveFirebaseConfig();
  const source = getActiveFirebaseConfigSource();
  const [rawConfig, setRawConfig] = useState(
    existing ? JSON.stringify(existing, null, 2) : ''
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await saveCustomFirebaseConfig(rawConfig);
      onConfigured();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Invalid Firebase configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    await clearCustomFirebaseConfig();
    setRawConfig('');
    onConfigured();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="firebase-modal-title"
    >
      <div className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-blue-700" />
            <h3 id="firebase-modal-title" className="text-lg font-bold text-slate-900">
              Connect Firebase Project
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
            aria-label="Close Firebase configuration"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-4">
          <div className="text-sm text-slate-600 space-y-1">
            <p>
              Paste your <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">firebaseConfig</code> object
              from Firebase Console (Project Settings → Web App), or set{' '}
              <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">VITE_FIREBASE_*</code> environment variables.
            </p>
            {source !== 'unconfigured' && (
              <p className="flex items-center gap-1.5 text-emerald-700 font-medium pt-1">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Active source: {source === 'env' ? 'Environment variables (VITE_FIREBASE_*)' : 'Saved custom config'}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="firebase-config-textarea" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Firebase Config JSON or JS Object
            </label>
            <textarea
              id="firebase-config-textarea"
              rows={8}
              value={rawConfig}
              onChange={(e) => setRawConfig(e.target.value)}
              placeholder={SAMPLE_SNIPPET}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-3 font-mono text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-800">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {source === 'custom' ? (
              <button
                type="button"
                onClick={handleClear}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50 flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Saved Config
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-60 transition-colors"
              >
                {saving ? 'Connecting...' : 'Save & Connect Firebase'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
