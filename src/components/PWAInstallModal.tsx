import React, { useState } from 'react';
import { Download, Monitor, Smartphone, X, Share, PlusSquare, CheckCircle2 } from 'lucide-react';

interface PWAInstallModalProps {
  open: boolean;
  onClose: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
  onInstallClick: () => Promise<boolean>;
}

type PlatformTab = 'android' | 'ios' | 'desktop';

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({
  open,
  onClose,
  isInstallable,
  isInstalled,
  onInstallClick,
}) => {
  const [activeTab, setActiveTab] = useState<PlatformTab>(() => {
    if (typeof navigator !== 'undefined') {
      const ua = navigator.userAgent.toLowerCase();
      if (/iphone|ipad|ipod/.test(ua)) return 'ios';
      if (/android/.test(ua)) return 'android';
    }
    return 'desktop';
  });

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-modal-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 sm:hidden" />

        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-200">
          <div>
            <h3 id="pwa-modal-title" className="text-lg font-bold text-slate-900">
              Install LeadPulse AI App
            </h3>
            <p className="text-sm text-slate-600 mt-0.5">
              Launch from your home screen in standalone mode with offline access.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            aria-label="Close install instructions"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {isInstalled ? (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>LeadPulse AI is already installed and running as a standalone app.</span>
            </div>
          ) : isInstallable ? (
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">One-Click Browser Install Ready</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Add LeadPulse AI directly to your device home screen or app dock.
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const ok = await onInstallClick();
                  if (ok) onClose();
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                Install Now
              </button>
            </div>
          ) : null}

          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'android'}
              onClick={() => setActiveTab('android')}
              className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                activeTab === 'android'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              Android
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ios'}
              onClick={() => setActiveTab('ios')}
              className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                activeTab === 'ios'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Share className="w-3.5 h-3.5" />
              iPhone
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'desktop'}
              onClick={() => setActiveTab('desktop')}
              className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                activeTab === 'desktop'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              Desktop
            </button>
          </div>

          {activeTab === 'android' && (
            <ol className="space-y-3 text-sm text-slate-700">
              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5">01.</span>
                <span>Open LeadPulse AI in <strong>Google Chrome</strong> on your Android device.</span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5">02.</span>
                <span>Tap the <strong>three-dot menu (⋮)</strong> in the top-right corner of Chrome.</span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5">03.</span>
                <span>Select <strong>Install app</strong> or <strong>Add to Home screen</strong> and confirm.</span>
              </li>
            </ol>
          )}

          {activeTab === 'ios' && (
            <ol className="space-y-3 text-sm text-slate-700">
              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5">01.</span>
                <span>Open LeadPulse AI in <strong>Safari</strong> on your iPhone or iPad.</span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5">02.</span>
                <span className="flex items-center gap-1.5 flex-wrap">
                  Tap the <strong>Share</strong> button <Share className="w-4 h-4 inline text-blue-700" /> in the bottom Safari toolbar.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5">03.</span>
                <span className="flex items-center gap-1.5 flex-wrap">
                  Scroll down and tap <strong>Add to Home Screen</strong> <PlusSquare className="w-4 h-4 inline text-slate-700" />, then tap <strong>Add</strong>.
                </span>
              </li>
            </ol>
          )}

          {activeTab === 'desktop' && (
            <ol className="space-y-3 text-sm text-slate-700">
              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5">01.</span>
                <span>Open LeadPulse AI in <strong>Chrome</strong>, <strong>Edge</strong>, or <strong>Brave</strong> on Windows, macOS, or Linux.</span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5">02.</span>
                <span>Click the <strong>Install icon</strong> on the right edge of the browser address bar (or open the browser menu).</span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5">03.</span>
                <span>Click <strong>Install</strong> to launch LeadPulse AI in its own standalone desktop window.</span>
              </li>
            </ol>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
