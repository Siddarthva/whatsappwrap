import { useState } from 'react';
import { CheckCircle2, Lock, ShieldAlert, Trash2, X } from 'lucide-react';
import { testGroqConnection } from '@/services/ai/groqClient';
import { useAppStore } from '@/store/useAppStore';

export function PrivacyModal({ open, onClose }) {
  const clearCurrentSession = useAppStore((s) => s.clearCurrentSession);
  const resetAllData = useAppStore((s) => s.resetAllData);

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [notice, setNotice] = useState('');

  if (!open) return null;

  const handleDiagnostic = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testGroqConnection();
    setTestResult(res);
    setTesting(false);
  };

  const handleWipeAll = async () => {
    await resetAllData();
    setNotice('All locally stored IndexedDB cards and session data were deleted.');
    setTimeout(() => setNotice(''), 3500);
  };

  const handleClearSession = () => {
    clearCurrentSession();
    setNotice('Current session cleared.');
    setTimeout(() => setNotice(''), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-deep-green/75 px-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
    >
      <div className="w-full max-w-md rounded-3xl border border-line-subtle bg-surface p-6 text-ink shadow-card">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-soft-bg text-forest">
              <Lock className="h-5 w-5" />
            </span>
            <div>
              <h2 id="privacy-modal-title" className="font-display text-lg font-bold text-ink">
                Privacy & Local Data
              </h2>
              <p className="text-xs text-ink-muted">Browser-first architecture</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-soft-bg text-ink-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2.5 text-xs leading-relaxed text-ink-muted">
          <p>
            <strong className="text-ink">100% Browser Parsing:</strong> Your WhatsApp{' '}
            <code>.txt</code> export is parsed and analyzed locally inside a browser Web Worker.
            Raw chat files are never uploaded or stored on any server.
          </p>
          <p>
            <strong className="text-ink">IndexedDB Storage:</strong> Generated 30-card decks and
            statistics are saved locally in your browser’s IndexedDB so reloads don’t lose your
            Wrapped.
          </p>
          <p>
            <strong className="text-ink">Optional Groq AI:</strong> Only when you grant consent
            for a session are aggregate statistics and anonymized category summaries (never raw
            messages or quotes) sent through <code>/api/groq</code>. API credentials remain
            strictly server-side.
          </p>
        </div>

        {/* Compact Groq Diagnostic */}
        <div className="mt-4 rounded-2xl border border-line-subtle bg-soft-bg p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-ink">Groq AI Proxy Status</span>
            <button
              type="button"
              disabled={testing}
              onClick={handleDiagnostic}
              className="rounded-full bg-forest px-3.5 py-1.5 text-[11px] font-bold text-mint hover:bg-deep-green disabled:opacity-45"
            >
              {testing ? 'Checking...' : 'Check Connection'}
            </button>
          </div>
          {testResult && (
            <div
              className={`mt-2 flex items-center gap-1.5 text-[11px] font-medium ${
                testResult.ok ? 'text-forest' : 'text-red-800'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-wa-green" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-red-700" />
              )}
              <span>{testResult.message}</span>
            </div>
          )}
        </div>

        {/* Clear Local Data Controls */}
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleClearSession}
            className="rounded-full border border-line-subtle bg-soft-bg px-4 py-2 text-xs font-semibold text-ink hover:border-wa-green"
          >
            Clear Current Session
          </button>
          <button
            type="button"
            onClick={handleWipeAll}
            className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-800 hover:bg-red-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete All Local Data</span>
          </button>
        </div>

        {notice && <p className="mt-3 text-xs font-semibold text-wa-green">{notice}</p>}
      </div>
    </div>
  );
}
