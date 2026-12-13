import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileDown,
  Grid,
  List,
  Loader2,
  PlayCircle,
  X,
} from 'lucide-react';
import { WrappedCardRenderer } from '@/components/cards/CardTemplates';
import { WrappedGridView, WrappedListView } from '@/components/cards/WrappedViews';
import { PrivacyModal } from '@/components/common/PrivacyModal';
import { PdfExportModal } from '@/components/export/PdfExportModal';
import { APP_CONFIG } from '@/config/appConfig';
import { exportIndividualCardPng } from '@/services/export/exportCard';
import { EXPORT_CONFIG } from '@/services/export/exportConfig';
import { exportWrappedPdf } from '@/services/export/exportWrappedPdf';
import { nextAnimationFrame } from '@/services/export/exportUtils';
import { useAppStore } from '@/store/useAppStore';

const MotionDiv = motion.div;

const VIEW_MODES = [
  { id: 'story', label: 'Story', icon: PlayCircle },
  { id: 'list', label: 'List', icon: List },
  { id: 'grid', label: 'Grid', icon: Grid },
];

export function WrappedPage() {
  const prefersReduced = useReducedMotion();
  const disableMotion =
    !APP_CONFIG.animation.enabled ||
    (APP_CONFIG.animation.respectReducedMotion && prefersReduced);

  const cards = useAppStore((s) => s.cards);
  const currentCardIndex = useAppStore((s) => s.currentCardIndex);
  const setCurrentCardIndex = useAppStore((s) => s.setCurrentCardIndex);
  const viewMode = useAppStore((s) => s.viewMode);
  const setViewMode = useAppStore((s) => s.setViewMode);
  const aiWarnings = useAppStore((s) => s.aiWarnings);

  const [exportStatus, setExportStatus] = useState('');
  const [exportingCardId, setExportingCardId] = useState(null);
  const [exportTargetCard, setExportTargetCard] = useState(null);
  const [posterScale, setPosterScale] = useState(0.54);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  // Full PDF export modal state
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfStatus, setPdfStatus] = useState('idle');
  const [pdfProgress, setPdfProgress] = useState({ current: 0, total: 30, cardTitle: '' });
  const [pdfError, setPdfError] = useState('');

  const stageRef = useRef(null);
  const exportRef = useRef(null);
  const pdfAbortRef = useRef(null);
  const touchStartX = useRef(null);

  const activeCard = cards[currentCardIndex] || null;
  const cardToRenderInExport = exportTargetCard || activeCard;

  useEffect(() => {
    if (viewMode !== 'story') return;
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const sx = rect.width / EXPORT_CONFIG.baseWidth;
      const sy = rect.height / EXPORT_CONFIG.baseHeight;
      setPosterScale(Math.max(0.28, Math.min(sx, sy)));
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, [viewMode, cards.length]);

  const goPrev = useCallback(() => {
    setCurrentCardIndex(currentCardIndex - 1);
  }, [currentCardIndex, setCurrentCardIndex]);

  const goNext = useCallback(() => {
    setCurrentCardIndex(currentCardIndex + 1);
  }, [currentCardIndex, setCurrentCardIndex]);

  useEffect(() => {
    if (viewMode !== 'story') return;
    const onKeyDown = (e) => {
      if (pdfModalOpen) {
        if (e.key === 'Escape' && pdfStatus !== 'exporting') setPdfModalOpen(false);
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'Escape') {
        setViewMode('grid');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, goPrev, goNext, pdfModalOpen, pdfStatus, setViewMode]);

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const delta = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
    touchStartX.current = null;
    if (delta > 48) goPrev();
    else if (delta < -48) goNext();
  };

  const renderCardIntoExportContainer = useCallback(async (card) => {
    setExportTargetCard(card);
    await nextAnimationFrame();
    await nextAnimationFrame();
    return exportRef.current;
  }, []);

  const handleExportCard = async (targetCard = activeCard) => {
    if (!targetCard || exportingCardId) return;
    try {
      setExportingCardId(targetCard.id);
      setExportStatus(
        `Rendering ${APP_CONFIG.export.width}×${APP_CONFIG.export.height} PNG...`
      );
      const el = await renderCardIntoExportContainer(targetCard);
      const res = await exportIndividualCardPng(el, targetCard, {
        pixelRatio: EXPORT_CONFIG.pngPixelRatio,
      });
      setExportStatus(`Saved ${res.filename}`);
      setTimeout(() => setExportStatus(''), 2600);
    } catch (err) {
      setExportStatus(err instanceof Error ? err.message : 'PNG export failed.');
    } finally {
      setExportingCardId(null);
      setExportTargetCard(null);
    }
  };

  const handleOpenPdfModal = () => {
    setPdfStatus('idle');
    setPdfError('');
    setPdfProgress({ current: 0, total: cards.length, cardTitle: '' });
    setPdfModalOpen(true);
  };

  const handleStartPdfExport = async () => {
    if (cards.length === 0) return;
    const controller = new AbortController();
    pdfAbortRef.current = controller;
    setPdfStatus('exporting');
    setPdfError('');
    setPdfProgress({ current: 0, total: cards.length, cardTitle: cards[0]?.title || '' });

    try {
      await exportWrappedPdf({
        cards,
        mode: activeCard?.mode,
        signal: controller.signal,
        renderCardElement: renderCardIntoExportContainer,
        onProgress: (prog) => setPdfProgress(prog),
      });
      setPdfStatus('success');
    } catch (err) {
      if (err?.name === 'AbortError') {
        setPdfStatus('idle');
        setPdfProgress({ current: 0, total: cards.length, cardTitle: '' });
      } else {
        setPdfStatus('error');
        setPdfError(err instanceof Error ? err.message : 'Failed to generate PDF.');
      }
    } finally {
      pdfAbortRef.current = null;
      setExportTargetCard(null);
    }
  };

  const handleOpenInStory = (index) => {
    setCurrentCardIndex(index);
    setViewMode('story');
  };

  if (!activeCard) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-soft-bg px-4 text-center">
        <h1 className="font-display text-2xl font-bold text-ink">No Wrapped generated yet</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Upload a WhatsApp <code>.txt</code> export to generate your 30 cards.
        </p>
        <Link
          to="/import"
          className="mt-6 rounded-full bg-forest px-6 py-3 text-sm font-bold text-mint"
        >
          Create Wrapped
        </Link>
      </div>
    );
  }

  const scaledW = Math.round(EXPORT_CONFIG.baseWidth * posterScale);
  const scaledH = Math.round(EXPORT_CONFIG.baseHeight * posterScale);

  return (
    <div className="min-h-screen bg-soft-bg text-ink flex flex-col">
      {/* Results Navigation Header (List & Grid views) */}
      {viewMode !== 'story' && (
        <header className="sticky top-0 z-30 border-b border-line-subtle bg-surface/95 backdrop-blur-md">
          <div className="mx-auto flex flex-wrap items-center justify-between gap-3 max-w-6xl px-4 py-3 sm:px-6">
            <Link
              to="/"
              className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-forest"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-forest text-sm font-bold text-mint">
                W
              </span>
              <span>WhatsAppWrap</span>
            </Link>

            {/* Story / List / Grid Selector */}
            <div
              role="tablist"
              aria-label="Card viewing mode"
              className="inline-flex items-center rounded-full border border-line-subtle bg-soft-bg p-1"
            >
              {VIEW_MODES.map((m) => {
                const Icon = m.icon;
                const active = viewMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setViewMode(m.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${active ? 'bg-forest text-mint shadow-sm' : 'text-ink-muted hover:text-ink'
                      }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleOpenPdfModal}
                aria-label="Download All 30 Cards as PDF"
                className="inline-flex items-center gap-1.5 rounded-full bg-forest px-3.5 py-2 text-xs font-bold text-mint transition hover:bg-deep-green sm:px-4"
              >
                <FileDown className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Download All 30 Cards as PDF</span>
                <span className="sm:hidden">PDF (30)</span>
              </button>
              <Link
                to="/import"
                className="rounded-full px-3 py-2 text-xs font-semibold text-ink-muted hover:bg-soft-bg hover:text-forest"
              >
                New Chat
              </Link>
            </div>
          </div>

          {exportStatus && (
            <div className="border-t border-line-subtle bg-soft-bg px-4 py-1.5 text-center text-xs font-semibold text-forest">
              {exportStatus}
            </div>
          )}
        </header>
      )}

      {/* Warnings Banner in List/Grid */}
      {viewMode !== 'story' && aiWarnings.length > 0 && (
        <div className="mx-auto mt-4 w-full max-w-4xl px-4">
          <div className="rounded-2xl border border-line-subtle bg-surface px-4 py-2.5 text-xs text-ink-muted">
            {aiWarnings[0]}
          </div>
        </div>
      )}

      {/* B. List View */}
      {viewMode === 'list' && (
        <div className="flex-1">
          <WrappedListView
            cards={cards}
            onOpenStory={handleOpenInStory}
            onDownloadCard={handleExportCard}
            exportingCardId={exportingCardId}
          />
        </div>
      )}

      {/* C. Grid View */}
      {viewMode === 'grid' && (
        <div className="flex-1">
          <WrappedGridView
            cards={cards}
            onOpenStory={handleOpenInStory}
            onDownloadCard={handleExportCard}
            exportingCardId={exportingCardId}
          />
        </div>
      )}

      {viewMode !== 'story' && (
        <footer className="border-t border-line-subtle bg-surface py-8 text-xs text-ink-muted">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-center px-4 sm:px-6">
            <p>
              Made with &lt;3 by{" "}
              <a
                href="https://github.com/Siddarthva"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-forest underline underline-offset-4"
              >
                Siddarth
              </a>
            </p>
          </div>
        </footer>
      )}

      {/* A. Immersive Story View */}
      {viewMode === 'story' && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-deep-green px-3 py-3 text-white sm:px-6"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div className="relative flex h-full w-full max-w-[540px] flex-col gap-2.5 sm:max-h-[900px]">
            {/* 30-Segment Progress Indicator */}
            <div className="grid grid-cols-[repeat(30,minmax(0,1fr))] gap-1 px-1" aria-label="Story progress">
              {cards.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  aria-label={`Jump to card ${idx + 1}: ${c.title}`}
                  onClick={() => setCurrentCardIndex(idx)}
                  className={`h-1.5 rounded-full transition-colors ${idx <= currentCardIndex ? 'bg-mint' : 'bg-white/20 hover:bg-white/40'
                    }`}
                />
              ))}
            </div>

            {/* Story Top Bar */}
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex min-w-0 items-center gap-2">
                <span className="rounded-lg bg-white/10 px-2 py-1 font-display text-xs font-bold text-mint">
                  {String(activeCard.number).padStart(2, '0')} / 30
                </span>
                <span className="truncate text-xs font-semibold text-mint/90">{activeCard.title}</span>
              </div>

              <div className="flex items-center gap-1.5">
                <div
                  role="tablist"
                  aria-label="Card viewing mode"
                  className="inline-flex items-center rounded-full bg-white/10 p-0.5"
                >
                  {VIEW_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      role="tab"
                      aria-selected={viewMode === m.id}
                      onClick={() => setViewMode(m.id)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${viewMode === m.id ? 'bg-mint text-deep-green' : 'text-white/80 hover:text-white'
                        }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  aria-label="Exit story view"
                  onClick={() => setViewMode('grid')}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {aiWarnings.length > 0 && currentCardIndex === 0 && (
              <div className="rounded-xl bg-white/10 px-3 py-1.5 text-[11px] text-mint">
                {aiWarnings[0]}
              </div>
            )}

            {/* Scaled 4:5 Poster Stage */}
            <div ref={stageRef} className="relative flex flex-1 min-h-0 items-center justify-center">
              <button
                type="button"
                aria-label="Previous card tap zone"
                onClick={goPrev}
                disabled={currentCardIndex === 0}
                className="absolute inset-y-10 left-0 z-20 w-1/5 bg-transparent focus:outline-none"
              />
              <button
                type="button"
                aria-label="Next card tap zone"
                onClick={goNext}
                disabled={currentCardIndex === cards.length - 1}
                className="absolute inset-y-10 right-0 z-20 w-1/5 bg-transparent focus:outline-none"
              />

              <div style={{ width: `${scaledW}px`, height: `${scaledH}px` }} className="relative shrink-0">
                <AnimatePresence mode="wait">
                  <MotionDiv
                    key={activeCard.id}
                    initial={disableMotion ? false : { opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={disableMotion ? undefined : { opacity: 0, x: -14 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    style={{
                      width: `${EXPORT_CONFIG.baseWidth}px`,
                      height: `${EXPORT_CONFIG.baseHeight}px`,
                      transform: `scale(${posterScale})`,
                      transformOrigin: 'top left',
                    }}
                  >
                    <WrappedCardRenderer card={activeCard} />
                  </MotionDiv>
                </AnimatePresence>
              </div>
            </div>

            {/* Desktop Prev/Next Arrows */}
            <button
              type="button"
              aria-label="Previous card"
              onClick={goPrev}
              disabled={currentCardIndex === 0}
              className="hidden sm:inline-flex fixed left-6 top-1/2 -translate-y-1/2 h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-forest/80 text-white transition hover:bg-emerald hover:text-deep-green disabled:opacity-25"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Next card"
              onClick={goNext}
              disabled={currentCardIndex === cards.length - 1}
              className="hidden sm:inline-flex fixed right-6 top-1/2 -translate-y-1/2 h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-forest/80 text-white transition hover:bg-emerald hover:text-deep-green disabled:opacity-25"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            {/* Story Bottom Export & Mobile Nav Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-0.5">
              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-1 sm:hidden">
                  <button
                    type="button"
                    aria-label="Previous card mobile"
                    onClick={goPrev}
                    disabled={currentCardIndex === 0}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white disabled:opacity-25"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next card mobile"
                    onClick={goNext}
                    disabled={currentCardIndex === cards.length - 1}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white disabled:opacity-25"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={Boolean(exportingCardId)}
                  aria-label={`Download ${activeCard.title} as PNG`}
                  onClick={() => handleExportCard(activeCard)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25 disabled:opacity-50"
                >
                  {exportingCardId === activeCard.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden xs:inline sm:inline">Download Card</span>
                  <span className="xs:hidden sm:hidden">PNG</span>
                </button>
                <button
                  type="button"
                  aria-label="Download All 30 Cards as PDF"
                  onClick={handleOpenPdfModal}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald px-3.5 py-1.5 text-xs font-bold text-deep-green shadow-soft transition hover:brightness-105"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Download All 30 Cards as PDF</span>
                  <span className="sm:hidden">30-Page PDF</span>
                </button>
              </div>

              {exportStatus && <span className="text-[11px] font-medium text-mint">{exportStatus}</span>}
            </div>
          </div>
        </div>
      )}

      {/* Full Wrapped PDF Export Modal */}
      <PdfExportModal
        open={pdfModalOpen}
        mode={activeCard.mode}
        totalCards={cards.length}
        status={pdfStatus}
        progress={pdfProgress}
        errorMessage={pdfError}
        onStartExport={handleStartPdfExport}
        onCancelExport={() => pdfAbortRef.current?.abort()}
        onClose={() => setPdfModalOpen(false)}
      />

      <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />

      {/* Dedicated Off-Screen 720x900 (4:5 -> 2160x2700 PNG) Export Container */}
      <div
        aria-hidden="true"
        data-testid="export-safe-container"
        style={{ position: 'fixed', left: '-9999px', top: 0, pointerEvents: 'none' }}
      >
        <div ref={exportRef}>
          {cardToRenderInExport && <WrappedCardRenderer card={cardToRenderInExport} exportMode />}
        </div>
      </div>
    </div>
  );
}
