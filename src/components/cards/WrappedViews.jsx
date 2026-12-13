import { useEffect, useRef, useState } from 'react';
import { Download, Eye } from 'lucide-react';
import { WrappedCardRenderer } from '@/components/cards/CardTemplates';
import { EXPORT_CONFIG } from '@/services/export/exportConfig';

export function ScaledPosterPreview({ card, rounded = true, decorative = true }) {
  const wrapperRef = useRef(null);
  const [scale, setScale] = useState(0.42);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const update = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setScale(w / EXPORT_CONFIG.baseWidth);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={wrapperRef}
      aria-hidden={decorative ? 'true' : undefined}
      className={`relative aspect-[4/5] w-full overflow-hidden ${rounded ? 'rounded-2xl' : ''}`}
    >
      <div
        style={{
          width: `${EXPORT_CONFIG.baseWidth}px`,
          height: `${EXPORT_CONFIG.baseHeight}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          pointerEvents: 'none',
        }}
      >
        <WrappedCardRenderer card={card} exportMode />
      </div>
    </div>
  );
}

export function WrappedListView({ cards, onOpenStory, onDownloadCard, exportingCardId }) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="divide-y divide-line-subtle overflow-hidden rounded-3xl border border-line-subtle bg-surface shadow-soft">
        {cards.map((card, idx) => {
          const isExporting = exportingCardId === card.id;
          return (
            <div
              key={card.id}
              onClick={() => onOpenStory(idx)}
              role="button"
              tabIndex={0}
              aria-label={`Open card ${card.number}: ${card.title} in Story View`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenStory(idx);
                }
              }}
              className="group flex items-center gap-3.5 px-4 py-3.5 transition hover:bg-pale-mint/45 sm:gap-4 sm:px-6"
            >
              <span className="w-7 shrink-0 font-display text-sm font-bold text-wa-green">
                {String(card.number).padStart(2, '0')}
              </span>

              <div className="w-12 shrink-0 overflow-hidden rounded-xl border border-line-subtle shadow-sm sm:w-14">
                <ScaledPosterPreview card={card} rounded={false} decorative />
              </div>

              <div className="min-w-0 flex-1">
                <div className="truncate font-display text-sm font-bold text-ink group-hover:text-forest sm:text-base">
                  {card.title}
                </div>
                <div className="mt-0.5 truncate text-xs text-ink-muted">
                  <span className="font-semibold text-forest">{card.mainStat.value}</span>
                  <span> · {card.mainStat.label}</span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={isExporting}
                  aria-label={`Download ${card.title} as PNG`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDownloadCard(card);
                  }}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line-subtle bg-soft-bg text-forest transition hover:border-wa-green hover:bg-pale-mint disabled:opacity-45"
                >
                  <Download className="h-4 w-4" />
                </button>
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-forest/5 px-3 py-1.5 text-xs font-semibold text-forest group-hover:bg-forest group-hover:text-mint">
                  <Eye className="h-3.5 w-3.5" />
                  <span>View</span>
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function WrappedGridView({ cards, onOpenStory, onDownloadCard, exportingCardId }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="grid grid-cols-1 gap-5 min-[430px]:grid-cols-2 lg:grid-cols-3 lg:gap-6">
        {cards.map((card, idx) => {
          const isExporting = exportingCardId === card.id;
          return (
            <div
              key={card.id}
              className="group relative flex flex-col rounded-3xl border border-line-subtle bg-surface p-3 shadow-soft transition hover:-translate-y-0.5 hover:border-wa-green hover:shadow-card"
            >
              <button
                type="button"
                onClick={() => onOpenStory(idx)}
                aria-label={`Open ${card.title} in Story View`}
                className="w-full text-left focus:outline-none"
              >
                <ScaledPosterPreview card={card} decorative />
              </button>

              <div className="mt-3 flex items-center justify-between gap-2 px-1 pb-1">
                <button
                  type="button"
                  onClick={() => onOpenStory(idx)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="text-[11px] font-bold uppercase tracking-wider text-wa-green">
                    Card {String(card.number).padStart(2, '0')} / 30
                  </div>
                  <div className="truncate font-display text-sm font-bold text-ink">
                    {card.title}
                  </div>
                </button>

                <button
                  type="button"
                  disabled={isExporting}
                  aria-label={`Download ${card.title} as PNG`}
                  onClick={() => onDownloadCard(card)}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line-subtle bg-soft-bg text-forest transition hover:border-wa-green hover:bg-pale-mint disabled:opacity-45"
                >
                  <Download className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
