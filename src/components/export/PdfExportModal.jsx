import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, FileText, Loader2, X } from 'lucide-react';
import { getWrappedPdfFilename } from '@/services/export/exportConfig';

const MotionDiv = motion.div;

export function PdfExportModal({
  open,
  mode,
  totalCards,
  status, // 'idle' | 'exporting' | 'success' | 'error'
  progress, // { current, total, cardTitle }
  errorMessage,
  onStartExport,
  onCancelExport,
  onClose,
}) {
  const prefersReduced = useReducedMotion();
  if (!open) return null;

  const isGroup = mode === 'group';
  const wrappedTypeLabel = isGroup ? 'Group Wrapped' : 'Personal Wrapped';
  const filename = getWrappedPdfFilename(mode);
  const pct = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-deep-green/80 px-4 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pdf-export-title"
      >
        <MotionDiv
          initial={prefersReduced ? false : { opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={prefersReduced ? undefined : { opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-md rounded-3xl border border-line-subtle bg-surface p-6 text-ink shadow-card"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-mint text-forest">
                <FileText className="h-5 w-5" />
              </span>
              <div>
                <h2 id="pdf-export-title" className="font-display text-lg font-bold text-ink">
                  Download All 30 Cards as PDF
                </h2>
                <p className="text-xs text-ink-muted">30-page high-resolution 4:5 deck</p>
              </div>
            </div>

            <button
              type="button"
              onClick={status === 'exporting' ? onCancelExport : onClose}
              aria-label="Close export modal"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-soft-bg text-ink-muted hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5 space-y-2.5 rounded-2xl border border-line-subtle bg-soft-bg p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-ink-muted">Wrapped Type</span>
              <span className="font-bold text-forest">{wrappedTypeLabel}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-muted">Number of Cards</span>
              <span className="font-bold text-ink">{totalCards} cards (1 per page)</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-muted">Output File</span>
              <span className="font-mono font-semibold text-emerald">{filename}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-muted">Estimated Status</span>
              <span className="font-medium text-ink">
                {status === 'idle' && 'Ready · Sequential browser render (~15–25s)'}
                {status === 'exporting' && `Rendering page ${progress.current} of ${progress.total}`}
                {status === 'success' && 'Complete · PDF downloaded'}
                {status === 'error' && 'Export interrupted'}
              </span>
            </div>
          </div>

          {status === 'exporting' && (
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-forest">
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald" />
                  <span className="truncate">{progress.cardTitle || 'Preparing card...'}</span>
                </span>
                <span className="shrink-0 font-mono">{pct}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-mint">
                <MotionDiv
                  className="h-full rounded-full bg-emerald"
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.2 }}
                />
              </div>
            </div>
          )}

          {status === 'success' && (
            <div className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald/30 bg-mint/60 px-3.5 py-2.5 text-xs font-semibold text-forest">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald" />
              <span>All {totalCards} cards exported cleanly to {filename}.</span>
            </div>
          )}

          {status === 'error' && (
            <div className="mt-4 flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{errorMessage || 'PDF generation failed.'}</span>
            </div>
          )}

          <div className="mt-6 flex items-center justify-end gap-2.5">
            {status === 'exporting' ? (
              <button
                type="button"
                onClick={onCancelExport}
                className="rounded-full border border-red-200 bg-red-50 px-5 py-2.5 text-xs font-bold text-red-800 hover:bg-red-100"
              >
                Cancel Export
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full border border-line-subtle px-5 py-2.5 text-xs font-semibold text-ink-muted hover:text-ink"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={onStartExport}
                  className="rounded-full bg-forest px-6 py-2.5 text-xs font-bold text-mint shadow-soft transition hover:bg-deep-green"
                >
                  {status === 'success' ? 'Download PDF Again' : 'Download All 30 Cards as PDF'}
                </button>
              </>
            )}
          </div>
        </MotionDiv>
      </div>
    </AnimatePresence>
  );
}
