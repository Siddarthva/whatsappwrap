import { Award, Film, Info, ShieldCheck, Sparkles, TrendingUp, Trophy } from 'lucide-react';
import { CountUpValue } from '@/components/animations/MotionPrimitives';
import { CardChart } from '@/components/charts/CardChart';
import { sanitizeCard } from '@/engine/privacy/contentGuard';
import { GREEN_THEMES } from '@/features/shared/cardDesignSystem';
import { getInitials } from '@/utils/format';

function PosterArtwork({ theme, layout }) {
  const stroke = theme.isDark ? 'rgba(185, 245, 208, 0.14)' : 'rgba(7, 94, 69, 0.1)';
  const accentFill = theme.isDark ? 'rgba(37, 211, 102, 0.12)' : 'rgba(37, 211, 102, 0.16)';

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 720 900"
      className="pointer-events-none absolute inset-0 h-full w-full"
      preserveAspectRatio="none"
    >
      {layout === 'editorial-poster' || layout === 'award-finale' ? (
        <>
          <circle cx="620" cy="130" r="190" fill="none" stroke={stroke} strokeWidth="2" />
          <circle cx="620" cy="130" r="120" fill={accentFill} />
          <circle cx="110" cy="790" r="160" fill="none" stroke={stroke} strokeWidth="1.5" />
        </>
      ) : layout === 'collectible-profile' || layout === 'cinematic-feature' ? (
        <>
          <rect
            x="36"
            y="36"
            width="648"
            height="828"
            rx="32"
            fill="none"
            stroke={stroke}
            strokeWidth="1.5"
          />
          <circle cx="580" cy="720" r="210" fill={accentFill} />
        </>
      ) : (
        <>
          <line x1="0" y1="220" x2="720" y2="220" stroke={stroke} strokeWidth="1" />
          <line x1="0" y1="740" x2="720" y2="740" stroke={stroke} strokeWidth="1" />
          <circle cx="650" cy="820" r="140" fill={accentFill} />
        </>
      )}
    </svg>
  );
}

function PosterHeader({ card, theme }) {
  return (
    <div className="relative z-10 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span
            style={{ backgroundColor: theme.pillBg, color: theme.pillText }}
            className="inline-flex items-center rounded-full px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em]"
          >
            {card.actTitle}
          </span>
          {card.engine === 'HYBRID' && (
            <span
              style={{ borderColor: theme.panelBorder, color: theme.textSecondary }}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
            >
              <Sparkles className="h-3 w-3" /> AI
            </span>
          )}
          {card.isSpeculative && (
            <span
              style={{ borderColor: theme.panelBorder, color: theme.textSecondary }}
              className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
            >
              Playful
            </span>
          )}
        </div>
        <h2
          style={{ color: theme.textPrimary }}
          className="mt-3 font-display text-[32px] font-bold leading-[1.08] tracking-tight"
        >
          {card.title}
        </h2>
        <p style={{ color: theme.textSecondary }} className="mt-1.5 text-[15px] font-medium">
          {card.subtitle}
        </p>
      </div>

      <span
        style={{
          backgroundColor: theme.panelBg,
          borderColor: theme.panelBorder,
          color: theme.textPrimary,
        }}
        className="shrink-0 rounded-2xl border px-3.5 py-1.5 font-display text-sm font-bold tracking-wider"
      >
        {String(card.number).padStart(2, '0')} / 30
      </span>
    </div>
  );
}

function PosterFooter({ card, theme }) {
  return (
    <div
      style={{ borderColor: theme.panelBorder, color: theme.textSecondary }}
      className="relative z-10 mt-auto flex items-center justify-between gap-4 border-t pt-4 text-xs"
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <Info className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{card.calculationBasis}</span>
      </span>
      <span style={{ color: theme.statColor }} className="shrink-0 font-display text-sm font-bold tracking-wider">
        WhatsAppWrap · {card.mode === 'group' ? 'GROUP' : 'PERSONAL'}
      </span>
    </div>
  );
}

/* 1. Editorial Poster Layout */
function EditorialPosterLayout({ card, theme, exportMode = false }) {
  return (
    <div className="relative z-10 flex flex-1 flex-col justify-between gap-6 py-6">
      <div>
        <div
          style={{ color: theme.textSecondary }}
          className="text-xs font-bold uppercase tracking-[0.18em]"
        >
          Headline Metric
        </div>
        <div
          style={{ color: theme.statColor }}
          className="mt-2 font-display text-[76px] font-bold leading-[0.95] tracking-tight"
        >
          <CountUpValue value={card.mainStat.value} staticRender={exportMode} />
        </div>
        <p style={{ color: theme.textPrimary }} className="mt-3 text-xl font-semibold">
          {card.mainStat.label}
        </p>
      </div>

      {card.supportingMetrics.length > 0 && (
        <div className="grid grid-cols-2 gap-3.5">
          {card.supportingMetrics.slice(0, 4).map((m, i) => (
            <div
              key={i}
              style={{ backgroundColor: theme.panelBg, borderColor: theme.panelBorder }}
              className="rounded-2xl border p-4"
            >
              <div style={{ color: theme.textSecondary }} className="text-xs font-semibold uppercase tracking-wider">
                {m.label}
              </div>
              <div style={{ color: theme.textPrimary }} className="mt-1 break-words font-display text-2xl font-bold">
                {m.value}
              </div>
            </div>
          ))}
        </div>
      )}

      <p style={{ color: theme.textPrimary }} className="text-base leading-relaxed">
        {card.interpretation}
      </p>
    </div>
  );
}

/* 2. Collectible Profile Card Layout */
function CollectibleProfileLayout({ card, theme }) {
  const spotlightName = card.highlightedParticipant || card.mainStat.value;
  const initials = getInitials(spotlightName);

  return (
    <div className="relative z-10 flex flex-1 flex-col justify-between gap-5 py-5">
      <div
        style={{ backgroundColor: theme.panelBg, borderColor: theme.panelBorder }}
        className="flex items-center gap-6 rounded-3xl border p-6"
      >
        <div
          style={{
            background: `linear-gradient(135deg, ${theme.accent}, #075E45)`,
            color: '#FFFFFF',
            borderColor: theme.statColor,
          }}
          className="flex h-28 w-28 shrink-0 items-center justify-center rounded-full border-4 font-display text-4xl font-bold shadow-soft"
        >
          {initials}
        </div>
        <div className="min-w-0">
          <div style={{ color: theme.textSecondary }} className="text-xs font-bold uppercase tracking-[0.16em]">
            Featured Persona
          </div>
          <div style={{ color: theme.textPrimary }} className="mt-1 truncate font-display text-3xl font-bold">
            {card.mainStat.value}
          </div>
          <p style={{ color: theme.textSecondary }} className="mt-1 text-sm font-medium">
            {card.mainStat.label}
          </p>
        </div>
      </div>

      {card.supportingMetrics.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          {card.supportingMetrics.slice(0, 4).map((m, i) => (
            <div
              key={i}
              style={{ backgroundColor: theme.panelBg, borderColor: theme.panelBorder }}
              className="rounded-2xl border px-4 py-3"
            >
              <div style={{ color: theme.accent }} className="text-xs font-bold uppercase tracking-wider">
                {m.label}
              </div>
              <div style={{ color: theme.textPrimary }} className="mt-1 text-sm font-bold">
                {m.value}
              </div>
              {m.sublabel && (
                <div style={{ color: theme.textSecondary }} className="mt-0.5 text-xs">
                  {m.sublabel}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <p style={{ color: theme.textPrimary }} className="text-base leading-relaxed">
          {card.interpretation}
        </p>
        {card.confidence < 0.7 && (
          <div style={{ color: theme.textSecondary }} className="flex items-center gap-1.5 text-xs">
            <ShieldCheck className="h-4 w-4" style={{ color: theme.accent }} />
            <span>Heuristic confidence: {Math.round(card.confidence * 100)}%</span>
          </div>
        )}
      </div>
    </div>
  );
}

/* 3. Leaderboard Poster Layout */
function LeaderboardPosterLayout({ card, theme }) {
  return (
    <div className="relative z-10 flex flex-1 flex-col justify-between gap-4 py-4">
      <div
        style={{ backgroundColor: theme.panelBg, borderColor: theme.panelBorder }}
        className="flex items-center justify-between rounded-3xl border px-6 py-4"
      >
        <div>
          <div style={{ color: theme.statColor }} className="font-display text-5xl font-bold">
            {card.mainStat.value}
          </div>
          <div style={{ color: theme.textSecondary }} className="mt-1 text-sm font-medium">
            {card.mainStat.label}
          </div>
        </div>
        {card.highlightedParticipant && (
          <span
            style={{ backgroundColor: theme.pillBg, color: theme.pillText }}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wider"
          >
            <Trophy className="h-3.5 w-3.5" />
            <span>{card.highlightedParticipant}</span>
          </span>
        )}
      </div>

      {card.chartData && card.chartData.length > 0 && (
        <CardChart chartType={card.chartType} chartData={card.chartData} theme={theme} />
      )}

      <div className="space-y-2">
        {card.supportingMetrics.slice(0, 5).map((m, idx) => (
          <div
            key={idx}
            style={{ backgroundColor: theme.panelBg, borderColor: theme.panelBorder }}
            className="rounded-2xl border px-4 py-2.5"
          >
            <div className="flex items-center justify-between text-sm font-bold">
              <span style={{ color: theme.textPrimary }}>{m.label}</span>
              <span style={{ color: theme.statColor }}>{m.value}</span>
            </div>
            {m.sublabel && (
              <div style={{ color: theme.textSecondary }} className="mt-0.5 text-xs">
                {m.sublabel}
              </div>
            )}
            {typeof m.percentage === 'number' && (
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/15">
                <div
                  style={{
                    width: `${Math.min(100, Math.max(4, m.percentage))}%`,
                    backgroundColor: theme.accent,
                  }}
                  className="h-full rounded-full"
                />
              </div>
            )}
          </div>
        ))}
      </div>

      <p style={{ color: theme.textSecondary }} className="text-sm leading-relaxed">
        {card.interpretation}
      </p>
    </div>
  );
}

/* 4. Split Showdown Multi-Panel Layout */
function SplitShowdownLayout({ card, theme }) {
  const left = card.supportingMetrics[0];
  const right = card.supportingMetrics[1];

  return (
    <div className="relative z-10 flex flex-1 flex-col justify-between gap-4 py-4">
      <div
        style={{ backgroundColor: theme.panelBg, borderColor: theme.panelBorder }}
        className="rounded-3xl border px-6 py-4"
      >
        <div style={{ color: theme.statColor }} className="font-display text-5xl font-bold">
          {card.mainStat.value}
        </div>
        <div style={{ color: theme.textSecondary }} className="mt-1 text-sm font-medium">
          {card.mainStat.label}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {left && (
          <div
            style={{ backgroundColor: '#075E45', color: '#FFFFFF' }}
            className="flex flex-col justify-between rounded-3xl p-5"
          >
            <div className="text-xs font-bold uppercase tracking-wider text-mint">{left.label}</div>
            <div className="mt-3 break-words font-display text-3xl font-bold text-white">{left.value}</div>
            {left.sublabel && <div className="mt-2 text-xs text-mint/85">{left.sublabel}</div>}
          </div>
        )}
        {right && (
          <div
            style={{ backgroundColor: '#E8F7EF', color: '#14231B' }}
            className="flex flex-col justify-between rounded-3xl border border-forest/15 p-5"
          >
            <div className="text-xs font-bold uppercase tracking-wider text-wa-green">{right.label}</div>
            <div className="mt-3 break-words font-display text-3xl font-bold text-forest">{right.value}</div>
            {right.sublabel && <div className="mt-2 text-xs text-forest/80">{right.sublabel}</div>}
          </div>
        )}
      </div>

      {card.chartData && card.chartData.length > 0 && (
        <CardChart chartType={card.chartType} chartData={card.chartData} theme={theme} />
      )}

      <p style={{ color: theme.textPrimary }} className="text-base leading-relaxed">
        {card.interpretation}
      </p>
    </div>
  );
}

/* 5. Editorial Timeline Layout */
function EditorialTimelineLayout({ card, theme }) {
  const eras = card.extra?.eras;

  return (
    <div className="relative z-10 flex flex-1 flex-col justify-between gap-4 py-4">
      <div
        style={{ backgroundColor: theme.panelBg, borderColor: theme.panelBorder }}
        className="rounded-3xl border px-6 py-4"
      >
        <div style={{ color: theme.statColor }} className="font-display text-5xl font-bold">
          {card.mainStat.value}
        </div>
        <div style={{ color: theme.textSecondary }} className="mt-1 text-sm font-medium">
          {card.mainStat.label}
        </div>
      </div>

      {card.chartData && card.chartData.length > 0 && (
        <CardChart chartType={card.chartType} chartData={card.chartData} theme={theme} />
      )}

      {Array.isArray(eras) && eras.length > 0 ? (
        <div className="space-y-2.5">
          {eras.slice(0, 3).map((e, i) => (
            <div
              key={i}
              style={{ backgroundColor: theme.panelBg, borderColor: theme.panelBorder }}
              className="flex items-start gap-3 rounded-2xl border p-3.5"
            >
              <span
                style={{ backgroundColor: theme.pillBg, color: theme.pillText }}
                className="mt-0.5 shrink-0 rounded-lg px-2 py-0.5 font-display text-xs font-bold"
              >
                0{i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 text-sm font-bold">
                  <span style={{ color: theme.textPrimary }}>{e.title}</span>
                  <span style={{ color: theme.accent }} className="text-xs">
                    {e.vibe}
                  </span>
                </div>
                <div style={{ color: theme.textSecondary }} className="mt-0.5 text-xs">
                  {e.period} · {e.summary}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        card.supportingMetrics.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            {card.supportingMetrics.slice(0, 4).map((m, i) => (
              <div
                key={i}
                style={{ backgroundColor: theme.panelBg, borderColor: theme.panelBorder }}
                className="rounded-2xl border p-3.5"
              >
                <div style={{ color: theme.accent }} className="text-xs font-bold">
                  {m.label}
                </div>
                <div style={{ color: theme.textPrimary }} className="mt-0.5 text-base font-bold">
                  {m.value}
                </div>
                {m.sublabel && (
                  <div style={{ color: theme.textSecondary }} className="text-xs">
                    {m.sublabel}
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      )}

      <p style={{ color: theme.textSecondary }} className="text-sm leading-relaxed">
        {card.interpretation}
      </p>
    </div>
  );
}

/* 6. Aggregate Highlight & Moment Poster Layout (Zero message text or quote bubbles) */
function HighlightPosterLayout({ card, theme }) {
  return (
    <div className="relative z-10 flex flex-1 flex-col justify-between gap-4 py-4">
      <div
        style={{ backgroundColor: theme.panelBg, borderColor: theme.panelBorder }}
        className="flex items-center justify-between gap-4 rounded-3xl border p-5"
      >
        <div className="min-w-0">
          <span
            style={{ backgroundColor: theme.pillBg, color: theme.pillText }}
            className="inline-block rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider"
          >
            Aggregate Spotlight
          </span>
          <div style={{ color: theme.statColor }} className="mt-2 font-display text-4xl font-bold">
            {card.mainStat.value}
          </div>
          <div style={{ color: theme.textSecondary }} className="mt-1 text-sm font-medium">
            {card.mainStat.label}
          </div>
        </div>
        <TrendingUp className="h-11 w-11 shrink-0 opacity-30" style={{ color: theme.statColor }} />
      </div>

      {card.chartData && card.chartData.length > 0 && (
        <CardChart chartType={card.chartType} chartData={card.chartData} theme={theme} />
      )}

      {card.supportingMetrics.length > 0 && (
        <div className="space-y-2">
          {card.supportingMetrics.slice(0, 5).map((m, i) => (
            <div
              key={i}
              style={{ backgroundColor: theme.panelBg, borderColor: theme.panelBorder }}
              className="rounded-2xl border px-4 py-2.5"
            >
              <div style={{ color: theme.accent }} className="text-xs font-bold uppercase tracking-wider">
                {m.label}
              </div>
              <div style={{ color: theme.textPrimary }} className="mt-0.5 text-sm leading-snug font-medium">
                {m.value}
              </div>
            </div>
          ))}
        </div>
      )}

      <p style={{ color: theme.textSecondary }} className="text-sm leading-relaxed">
        {card.interpretation}
      </p>
    </div>
  );
}

/* 7. Cinematic Feature Layout */
function CinematicFeatureLayout({ card, theme }) {
  return (
    <div className="relative z-10 flex flex-1 flex-col justify-between gap-5 py-5">
      <div
        style={{ backgroundColor: theme.panelBg, borderColor: theme.panelBorder }}
        className="rounded-3xl border p-6"
      >
        <div style={{ color: theme.accent }} className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em]">
          <Film className="h-4 w-4" />
          <span>Feature Spotlight</span>
        </div>
        <div style={{ color: theme.textPrimary }} className="mt-3 font-display text-4xl font-bold leading-tight">
          {card.mainStat.value}
        </div>
        <p style={{ color: theme.textSecondary }} className="mt-2 text-sm font-medium">
          {card.mainStat.label}
        </p>
      </div>

      {card.supportingMetrics.length > 0 && (
        <div className="space-y-2.5">
          {card.supportingMetrics.slice(0, 4).map((m, i) => (
            <div
              key={i}
              style={{ backgroundColor: theme.panelBg, borderColor: theme.panelBorder }}
              className="flex items-start justify-between gap-3 rounded-2xl border px-4 py-3"
            >
              <span style={{ color: theme.accent }} className="shrink-0 text-xs font-bold uppercase tracking-wider">
                {m.label}
              </span>
              <span style={{ color: theme.textPrimary }} className="text-right text-sm font-medium">
                {m.value}
              </span>
            </div>
          ))}
        </div>
      )}

      <p style={{ color: theme.textPrimary }} className="text-base leading-relaxed">
        {card.interpretation}
      </p>
    </div>
  );
}

/* 8. Collectible Finale Award Poster Layout */
function AwardFinaleLayout({ card, theme, exportMode = false }) {
  return (
    <div className="relative z-10 flex flex-1 flex-col justify-between gap-5 py-5">
      <div className="flex items-center justify-between">
        <span
          style={{ backgroundColor: '#25D366', color: '#061C15' }}
          className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.16em]"
        >
          <Award className="h-4 w-4" />
          <span>Collector’s Finale Edition</span>
        </span>
      </div>

      <div>
        <div
          style={{ color: theme.statColor }}
          className="font-display text-[80px] font-bold leading-[0.95] tracking-tight"
        >
          <CountUpValue value={card.mainStat.value} staticRender={exportMode} />
        </div>
        <div style={{ color: theme.textPrimary }} className="mt-3 text-xl font-semibold">
          {card.mainStat.label}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3.5">
        {card.supportingMetrics.slice(0, 4).map((m, i) => (
          <div
            key={i}
            style={{ backgroundColor: theme.panelBg, borderColor: theme.panelBorder }}
            className="rounded-2xl border p-4"
          >
            <div style={{ color: theme.textSecondary }} className="text-xs font-bold uppercase tracking-wider">
              {m.label}
            </div>
            <div style={{ color: theme.textPrimary }} className="mt-1 font-display text-xl font-bold">
              {m.value}
            </div>
          </div>
        ))}
      </div>

      <div
        style={{ backgroundColor: theme.panelBg, borderColor: theme.panelBorder }}
        className="rounded-2xl border p-4"
      >
        <p style={{ color: theme.textPrimary }} className="text-base font-medium leading-relaxed">
          {card.interpretation}
        </p>
      </div>
    </div>
  );
}

export function WrappedCardRenderer({ card, exportMode = false }) {
  const safeCard = sanitizeCard(card).card;
  const theme = GREEN_THEMES[safeCard.themeVariant] || GREEN_THEMES['forest-mint'];
  const layout = safeCard.layout || 'editorial-poster';

  return (
    <div
      style={theme.bgStyle}
      data-layout={layout}
      data-theme-variant={theme.id}
      className={`whatsappwrap-poster-canvas flex flex-col justify-between p-11 ${
        exportMode ? '' : 'rounded-[32px] shadow-card'
      }`}
    >
      <PosterArtwork theme={theme} layout={layout} />
      <PosterHeader card={safeCard} theme={theme} />

      {safeCard.availability === 'unavailable' && (
        <div
          style={{ backgroundColor: theme.panelBg, borderColor: theme.panelBorder, color: theme.textSecondary }}
          className="relative z-10 mt-3 rounded-2xl border px-4 py-2 text-xs font-medium"
        >
          Limited export data for this metric — displaying verified available details.
        </div>
      )}

      {layout === 'editorial-poster' && <EditorialPosterLayout card={safeCard} theme={theme} exportMode={exportMode} />}
      {layout === 'collectible-profile' && <CollectibleProfileLayout card={safeCard} theme={theme} />}
      {layout === 'leaderboard-poster' && <LeaderboardPosterLayout card={safeCard} theme={theme} />}
      {layout === 'split-showdown' && <SplitShowdownLayout card={safeCard} theme={theme} />}
      {layout === 'editorial-timeline' && <EditorialTimelineLayout card={safeCard} theme={theme} />}
      {layout === 'quote-poster' && <HighlightPosterLayout card={safeCard} theme={theme} />}
      {layout === 'cinematic-feature' && <CinematicFeatureLayout card={safeCard} theme={theme} />}
      {layout === 'award-finale' && <AwardFinaleLayout card={safeCard} theme={theme} exportMode={exportMode} />}

      <PosterFooter card={safeCard} theme={theme} />
    </div>
  );
}
