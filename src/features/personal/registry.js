import { APP_CONFIG } from '@/config/appConfig';
import { PERSONAL_CARD_DESIGN_MAP } from '@/features/shared/cardDesignSystem';
import {
  formatDateShort,
  formatDecimal,
  formatDurationMinutes,
  formatDurationMs,
  formatHourLabel,
  formatNumber,
  formatPercent,
} from '@/utils/format';
import { buildPersonalRoast, pickByMetric } from './analysis';

const ACTS = {
  1: 'Act I · The Conversation Story',
  2: 'Act II · Texting Personalities',
  3: 'Act III · Emotional & Behavioural Intelligence',
  4: 'Act IV · Relationship Dynamics & Evolution',
  5: 'Act V · Awards, Predictions & Finale',
};

function makeCard({
  number,
  act,
  template,
  title,
  subtitle,
  engine,
  availability = 'available',
  confidence = 1,
  mainStat,
  highlightedParticipant = null,
  supportingMetrics = [],
  chartType = 'none',
  chartData = [],
  interpretation,
  calculationBasis,
  isSpeculative = false,
  extra = {},
}) {
  const design = PERSONAL_CARD_DESIGN_MAP[number] || {
    layout: 'editorial-poster',
    themeVariant: 'forest-mint',
  };
  return {
    id: `personal-${number}`,
    number,
    act,
    actTitle: ACTS[act],
    mode: 'personal',
    template,
    layout: design.layout,
    themeVariant: design.themeVariant,
    title,
    subtitle,
    engine,
    availability,
    confidence,
    mainStat,
    highlightedParticipant,
    supportingMetrics,
    chartType,
    chartData,
    interpretation,
    calculationBasis,
    isSpeculative,
    extra,
  };
}

export function buildPersonalDeck({ conversation, analytics, aiInsights = {} }) {
  const pA = analytics.participants[0] || null;
  const pB = analytics.participants[1] || null;
  const pair = [pA, pB].filter(Boolean);
  const aiActive = Object.keys(aiInsights).length > 0;
  const themes = analytics.recurringThemes || [];
  const getAI = (num) => aiInsights[`personal-${num}`] || null;

  // 01. The Two-Person Universe
  const ai01 = getAI(30);
  const card01 = makeCard({
    number: 1,
    act: 1,
    template: 'big-number',
    title: 'The Two-Person Universe',
    subtitle: pA && pB ? `${pA.name} & ${pB.name}` : conversation.title,
    engine: aiActive ? 'HYBRID' : 'JS',
    mainStat: {
      value: formatNumber(analytics.totalMessages),
      label: 'Total messages exchanged',
    },
    supportingMetrics: [
      { label: 'Total Words', value: formatNumber(analytics.totalWords) },
      { label: 'Active Days', value: formatNumber(analytics.activeDays) },
      {
        label: 'Date Span',
        value: `${formatDateShort(analytics.firstMessageAt)} – ${formatDateShort(analytics.lastMessageAt)}`,
      },
      { label: 'Chat Sessions', value: formatNumber(analytics.totalSessions) },
    ],
    interpretation:
      ai01?.headline ||
      `Across ${analytics.activeDays} active days, you built a private universe of ${formatNumber(analytics.totalWords)} words.`,
    calculationBasis: 'Counted all non-system messages (text, media placeholders, and deleted markers).',
  });

  // 02. The Conversation Champion
  const diffPct = pA && pB ? Math.abs(pA.percentageShare - pB.percentageShare) : 0;
  const card02 = makeCard({
    number: 2,
    act: 1,
    template: 'comparison',
    title: 'The Conversation Champion',
    subtitle: 'Who carried the message volume',
    engine: 'JS',
    availability: pair.length >= 2 ? 'available' : 'partial',
    mainStat: {
      value: pA ? `${pA.percentageShare}%` : 'N/A',
      label: pA ? `${pA.name} led total volume` : 'Insufficient participants',
    },
    highlightedParticipant: pA?.name || null,
    supportingMetrics: pair.map((p) => ({
      label: p.name,
      value: `${formatNumber(p.totalMessages)} msgs`,
      sublabel: `${p.percentageShare}% share`,
      percentage: p.percentageShare,
    })),
    chartType: 'comparison',
    chartData: pair.map((p) => ({ name: p.name, value: p.totalMessages })),
    interpretation:
      pA && pB
        ? diffPct < 5
          ? `Virtually a 50/50 split — ${pA.name} edged ahead by just ${formatDecimal(diffPct, 1)} percentage points.`
          : `${pA.name} sent ${formatNumber(pA.totalMessages - pB.totalMessages)} more messages than ${pB.name}.`
        : 'Only one sender was detected in this export.',
    calculationBasis: 'Percentage share computed over total non-system messages per participant.',
  });

  // 03. The First-Move Specialist
  const topInitiator = pickByMetric(pair, (p) => p.sessionsInitiated);
  const card03 = makeCard({
    number: 3,
    act: 1,
    template: 'comparison',
    title: 'The First-Move Specialist',
    subtitle: 'Who breaks the silence first',
    engine: 'JS',
    availability: analytics.totalSessions > 0 ? 'available' : 'unavailable',
    mainStat: {
      value: topInitiator ? `${topInitiator.initiationRate}%` : '0%',
      label: topInitiator
        ? `${topInitiator.name} started ${topInitiator.sessionsInitiated} sessions`
        : 'No sessions',
    },
    highlightedParticipant: topInitiator?.name || null,
    supportingMetrics: pair.map((p) => ({
      label: p.name,
      value: `${p.sessionsInitiated} starts`,
      sublabel: `${p.initiationRate}% of ${analytics.totalSessions} sessions`,
      percentage: p.initiationRate,
    })),
    chartType: 'comparison',
    chartData: pair.map((p) => ({ name: p.name, value: p.sessionsInitiated })),
    interpretation: topInitiator
      ? `${topInitiator.name} opened ${topInitiator.sessionsInitiated} out of ${analytics.totalSessions} conversation sessions after a ${analytics.config.sessionGapHours}h+ pause.`
      : 'Not enough session boundaries to determine an initiator.',
    calculationBasis: `New session defined after ${analytics.config.sessionGapHours} hours of inactivity.`,
  });

  // 04. The Fastest Fingers Award
  const withResp = pair.filter((p) => p.medianResponseTimeMs !== null);
  const fastestMedian =
    withResp.length > 0
      ? [...withResp].sort((a, b) => a.medianResponseTimeMs - b.medianResponseTimeMs)[0]
      : null;
  const card04 = makeCard({
    number: 4,
    act: 1,
    template: 'comparison',
    title: 'The Fastest Fingers Award',
    subtitle: 'Median vs. average reply speed',
    engine: 'JS',
    availability: withResp.length > 0 ? 'available' : 'unavailable',
    mainStat: {
      value: fastestMedian ? formatDurationMs(fastestMedian.medianResponseTimeMs) : 'N/A',
      label: fastestMedian ? `${fastestMedian.name}'s median reply time` : 'Insufficient reply pairs',
    },
    highlightedParticipant: fastestMedian?.name || null,
    supportingMetrics: pair.map((p) => ({
      label: p.name,
      value: formatDurationMs(p.medianResponseTimeMs),
      sublabel: `Avg ${formatDurationMs(p.avgResponseTimeMs)} · Fastest ${formatDurationMs(p.fastestResponseTimeMs)} (${p.responseSampleCount} replies)`,
    })),
    interpretation: fastestMedian
      ? `${fastestMedian.name} replies in a median of ${formatDurationMs(fastestMedian.medianResponseTimeMs)}, keeping momentum high without letting overnight gaps distort the average.`
      : 'Need alternating turns within 4 hours to measure reply times.',
    calculationBasis: `Turn-change gaps capped at ${analytics.config.responseTimeCapHours} hours to exclude sleep/away periods.`,
  });

  // 05. The Midnight Connection
  const nightTotal = pair.reduce((sum, p) => sum + p.nightOwlMessages, 0);
  const nightWinner = pickByMetric(pair, (p) => p.nightOwlMessages);
  const card05 = makeCard({
    number: 5,
    act: 1,
    template: 'timeline',
    title: 'The Midnight Connection',
    subtitle: 'Conversations between 12 AM and 5 AM',
    engine: 'JS',
    availability: nightTotal > 0 ? 'available' : 'partial',
    mainStat: {
      value: formatNumber(nightTotal),
      label: nightWinner
        ? `Late-night texts · ${nightWinner.name} leads`
        : 'Late-night messages (12 AM – 5 AM)',
    },
    highlightedParticipant: nightWinner?.name || null,
    supportingMetrics: pair.map((p) => ({
      label: p.name,
      value: `${formatNumber(p.nightOwlMessages)} msgs`,
      sublabel: `${p.totalMessages > 0 ? formatPercent((p.nightOwlMessages / p.totalMessages) * 100) : '0%'} of their texts`,
    })),
    chartType: 'hourly',
    chartData: analytics.hourlyActivity.map((h) => ({ label: h.label, value: h.count, hour: h.hour })),
    interpretation:
      nightTotal > 0
        ? `${nightWinner?.name} sent ${nightWinner?.nightOwlMessages} messages during after-midnight hours.`
        : 'Zero messages recorded between midnight and 5 AM — healthy sleep schedules detected.',
    calculationBasis: 'Messages timestamped between 00:00 and 04:59 local chat time.',
  });

  // 06. The Conversation Marathon
  const ls = analytics.longestSession;
  const card06 = makeCard({
    number: 6,
    act: 1,
    template: 'big-number',
    title: 'The Conversation Marathon',
    subtitle: 'Your longest unbroken back-and-forth',
    engine: 'JS',
    availability: ls ? 'available' : 'unavailable',
    mainStat: {
      value: ls ? formatNumber(ls.messageCount) : '0',
      label: ls
        ? `Messages in one session (${formatDurationMinutes(ls.durationMinutes)})`
        : 'No marathon session',
    },
    supportingMetrics: ls
      ? [
          { label: 'Date', value: formatDateShort(ls.startTimestamp) },
          { label: 'Duration', value: formatDurationMinutes(ls.durationMinutes) },
          { label: 'Opened By', value: ls.initiator },
          ...Object.entries(ls.participantCounts).map(([name, count]) => ({
            label: name,
            value: `${formatNumber(count)} msgs`,
          })),
        ]
      : [],
    interpretation: ls
      ? `On ${formatDateShort(ls.startTimestamp)}, you traded ${formatNumber(ls.messageCount)} messages over ${formatDurationMinutes(ls.durationMinutes)} without hitting a ${analytics.config.sessionGapHours}-hour pause.`
      : 'Insufficient messages to identify a marathon session.',
    calculationBasis: `Single continuous session with no gap exceeding ${analytics.config.sessionGapHours} hours.`,
  });

  // 07. The Double-Texting Specialist
  const streakChamp = pickByMetric(pair, (p) => p.longestDoubleTextStreak);
  const card07 = makeCard({
    number: 7,
    act: 2,
    template: 'comparison',
    title: 'The Double-Texting Specialist',
    subtitle: 'Consecutive bursts before a reply',
    engine: 'JS',
    mainStat: {
      value: streakChamp ? `${streakChamp.longestDoubleTextStreak}×` : '0×',
      label: streakChamp ? `${streakChamp.name}'s longest streak` : 'No bursts recorded',
    },
    highlightedParticipant: streakChamp?.name || null,
    supportingMetrics: pair.map((p) => ({
      label: p.name,
      value: `${p.longestDoubleTextStreak} in a row`,
      sublabel: `Avg ${p.avgMessagesPerTurn} msgs/turn`,
      percentage: streakChamp
        ? Math.round((p.longestDoubleTextStreak / Math.max(1, streakChamp.longestDoubleTextStreak)) * 100)
        : 0,
    })),
    chartType: 'comparison',
    chartData: pair.map((p) => ({ name: p.name, value: p.longestDoubleTextStreak })),
    interpretation: streakChamp
      ? `${streakChamp.name} holds the record with ${streakChamp.longestDoubleTextStreak} back-to-back messages in a single uninterrupted turn.`
      : 'Messages alternated one-by-one.',
    calculationBasis: 'Maximum consecutive messages sent by the same participant without an intervening sender.',
  });

  // 08. The Essayist vs. The One-Word Merchant (Strictly numerical lengths, zero message text)
  const essayist = pickByMetric(pair, (p) => p.avgWordsPerMessage);
  const shorty = pickByMetric(pair, (p) => p.shortResponseRate);
  const card08 = makeCard({
    number: 8,
    act: 2,
    template: 'comparison',
    title: 'The Essayist vs. The One-Word Merchant',
    subtitle: 'Paragraph architects vs. crisp minimalists',
    engine: 'JS',
    availability: analytics.totalTextMessages > 0 ? 'available' : 'unavailable',
    mainStat: {
      value: essayist ? `${essayist.avgWordsPerMessage} words` : '0',
      label: essayist ? `${essayist.name}'s average message length` : 'No text messages',
    },
    highlightedParticipant: essayist?.name || null,
    supportingMetrics: pair.map((p) => ({
      label: p.name,
      value: `${p.avgWordsPerMessage} avg words`,
      sublabel: `Median ${p.medianWordsPerMessage} · Max ${p.longestMessageWordCount} words · ${Math.round(p.shortResponseRate * 100)}% short`,
    })),
    chartType: 'comparison',
    chartData: pair.map((p) => ({ name: p.name, value: p.avgWordsPerMessage })),
    interpretation:
      essayist && shorty
        ? `${essayist.name} writes the longest thoughts (${essayist.avgWordsPerMessage} words/msg, peaking at ${essayist.longestMessageWordCount} words), while ${shorty.name} keeps ${Math.round(shorty.shortResponseRate * 100)}% of replies to 1–2 words.`
        : 'Computed from text messages excluding media placeholders.',
    calculationBasis: 'Word count statistics calculated on text messages without displaying message contents.',
  });

  // 09. The Emoji Personality DNA
  const emojiChamp = pickByMetric(pair, (p) => p.emojisPer100Messages);
  const card09 = makeCard({
    number: 9,
    act: 2,
    template: 'ranking',
    title: 'The Emoji Personality DNA',
    subtitle: 'Signature reactions & emoji density',
    engine: 'JS',
    availability: analytics.topEmojis.length > 0 ? 'available' : 'partial',
    mainStat: {
      value: analytics.topEmojis[0]?.emoji || '—',
      label: analytics.topEmojis[0]
        ? `Top emoji (${formatNumber(analytics.topEmojis[0].count)} uses)`
        : 'No emojis detected',
    },
    highlightedParticipant: emojiChamp?.name || null,
    supportingMetrics: pair.map((p) => ({
      label: p.name,
      value: p.topEmojis.map((e) => `${e.emoji} ${e.count}`).join('  ') || 'No emojis',
      sublabel: `${p.emojisPer100Messages} emojis per 100 text msgs`,
    })),
    chartType: 'bar',
    chartData: analytics.topEmojis.slice(0, 6).map((e) => ({ label: e.emoji, value: e.count })),
    interpretation: emojiChamp
      ? `${emojiChamp.name} leads emoji density at ${emojiChamp.emojisPer100Messages} per 100 text messages.`
      : 'Very few Unicode emojis appeared in this chat.',
    calculationBasis: 'Aggregate Unicode emoji frequency across text messages.',
  });

  // 10. The Deleted Message Mystery
  const delChamp = pickByMetric(pair, (p) => p.deletedMessages);
  const card10 = makeCard({
    number: 10,
    act: 2,
    template: 'big-number',
    title: 'The Deleted Message Mystery',
    subtitle: 'Deleted-message marker counts',
    engine: 'JS',
    availability: analytics.totalDeletedMessages > 0 ? 'available' : 'partial',
    mainStat: {
      value: formatNumber(analytics.totalDeletedMessages),
      label: 'Deleted message markers found',
    },
    highlightedParticipant: delChamp?.name || null,
    supportingMetrics: pair.map((p) => ({
      label: p.name,
      value: `${formatNumber(p.deletedMessages)} deleted`,
    })),
    interpretation:
      analytics.totalDeletedMessages > 0
        ? `${delChamp?.name} left ${delChamp?.deletedMessages} deleted-message markers. WhatsAppWrap never recovers or displays message text.`
        : 'Zero deleted-message markers appear in this export.',
    calculationBasis: 'Counted explicit WhatsApp deleted-message markers only.',
  });

  // 11. The Link & Content Distributor (Category counts only)
  const linkTotal = pair.reduce((s, p) => s + p.linkCount, 0);
  const linkChamp = pickByMetric(pair, (p) => p.linkCount);
  const linkCats = analytics.linkCategories || [];
  const card11 = makeCard({
    number: 11,
    act: 2,
    template: 'ranking',
    title: 'The Link & Content Distributor',
    subtitle: 'Shared link categories & frequency',
    engine: 'JS',
    availability: linkTotal > 0 ? 'available' : 'partial',
    mainStat: {
      value: formatNumber(linkTotal),
      label: linkChamp ? `Links shared · ${linkChamp.name} leads` : 'External URLs shared',
    },
    highlightedParticipant: linkChamp?.name || null,
    supportingMetrics: [
      ...pair.map((p) => ({
        label: p.name,
        value: `${formatNumber(p.linkCount)} links`,
      })),
      ...linkCats.slice(0, 3).map((d) => ({
        label: `${d.category.toUpperCase()} Links`,
        value: `${d.count}×`,
      })),
    ],
    chartType: 'bar',
    chartData: linkCats.slice(0, 5).map((d) => ({ label: d.category, value: d.count })),
    interpretation:
      linkTotal > 0
        ? `Most frequent link category: ${linkCats[0]?.category || 'general'} (${linkCats[0]?.count || 0} shares).`
        : 'No external links were detected in this conversation.',
    calculationBasis: 'Classified shared URLs into high-level categories without displaying URLs.',
  });

  // 12. The Voice Note Personality
  const voiceCount = pair.reduce(
    (s, p) => s + (p.mediaBreakdown.voice_note || 0) + (p.mediaBreakdown.audio || 0),
    0
  );
  const mediaChamp = pickByMetric(pair, (p) => p.mediaMessages);
  const card12 = makeCard({
    number: 12,
    act: 2,
    template: 'ranking',
    title: 'The Voice Note Personality',
    subtitle: 'Media & audio sharing breakdown',
    engine: 'JS',
    availability: analytics.totalMediaMessages > 0 ? 'available' : 'partial',
    mainStat: {
      value: formatNumber(analytics.totalMediaMessages),
      label: `${formatNumber(voiceCount)} voice/audio notes · ${formatNumber(analytics.totalMediaMessages)} total media`,
    },
    highlightedParticipant: mediaChamp?.name || null,
    supportingMetrics: pair.map((p) => ({
      label: p.name,
      value: `${formatNumber(p.mediaMessages)} media`,
      sublabel: `${p.mediaBreakdown.voice_note + p.mediaBreakdown.audio} voice · ${p.mediaBreakdown.image} images · ${p.mediaBreakdown.sticker} stickers`,
    })),
    interpretation:
      analytics.totalMediaMessages > 0
        ? `${mediaChamp?.name} sent ${mediaChamp?.mediaMessages} media placeholders across the timeline.`
        : 'No media placeholders were found in this export.',
    calculationBasis: 'Classified identifiable media placeholder counts.',
  });

  // 13. The Unofficial Therapist
  const ai13 = getAI(13);
  const supportChamp = pickByMetric(pair, (p) => p.supportCount);
  const card13 = makeCard({
    number: 13,
    act: 3,
    template: 'personality',
    title: 'The Unofficial Therapist',
    subtitle: 'Supportive check-ins & listening cadence',
    engine: ai13 ? 'HYBRID' : 'JS',
    availability: ai13 || supportChamp ? 'available' : 'partial',
    confidence: ai13?.confidence ?? (supportChamp ? 0.65 : 0.35),
    mainStat: {
      value: ai13?.highlightedParticipant || supportChamp?.name || 'Balanced',
      label: 'Supportive anchor in key moments',
    },
    highlightedParticipant: ai13?.highlightedParticipant || supportChamp?.name || null,
    supportingMetrics: pair.map((p) => ({
      label: p.name,
      value: `${p.supportCount} supportive cues`,
    })),
    interpretation:
      ai13?.interpretation ||
      (supportChamp
        ? `${supportChamp.name} recorded ${supportChamp.supportCount} supportive interaction cues across the conversation.`
        : 'Supportive patterns were evenly balanced across aggregate interaction metrics.'),
    calculationBasis: ai13
      ? 'Aggregate support-cue statistics interpreted without displaying messages.'
      : 'Aggregate count of supportive interaction patterns.',
  });

  // 14. The Main Character
  const ai14 = getAI(14);
  const card14 = makeCard({
    number: 14,
    act: 3,
    template: 'personality',
    title: 'The Main Character',
    subtitle: 'Who drives the narrative pace',
    engine: ai14 ? 'HYBRID' : 'JS',
    confidence: ai14?.confidence ?? 0.6,
    mainStat: {
      value: ai14?.highlightedParticipant || streakChamp?.name || pA?.name || 'Shared',
      label: 'Narrative pace setter',
    },
    highlightedParticipant: ai14?.highlightedParticipant || streakChamp?.name || null,
    supportingMetrics: pair.map((p) => ({
      label: p.name,
      value: `${p.avgMessagesPerTurn} msgs/turn`,
      sublabel: `${p.percentageShare}% share`,
    })),
    interpretation:
      ai14?.interpretation ||
      `${(streakChamp || pA)?.name || 'One participant'} consistently set the narrative pace with multi-message turn bursts.`,
    calculationBasis: 'Turn length and participation share aggregate heuristics.',
  });

  // 15. The Professional Teaser (Aggregate frequency only, zero examples)
  const ai15 = getAI(15);
  const laughChamp = pickByMetric(pair, (p) => p.laughExpressionCount);
  const card15 = makeCard({
    number: 15,
    act: 3,
    template: 'quote',
    title: 'The Professional Teaser',
    subtitle: 'Aggregate banter & comedic energy patterns',
    engine: ai15 ? 'HYBRID' : 'JS',
    confidence: ai15?.confidence ?? 0.65,
    mainStat: {
      value: ai15?.highlightedParticipant || laughChamp?.name || 'Mutual',
      label: laughChamp ? `${laughChamp.laughExpressionCount} banter & laugh triggers` : 'Playful energy',
    },
    highlightedParticipant: ai15?.highlightedParticipant || laughChamp?.name || null,
    supportingMetrics: pair.map((p) => ({
      label: p.name,
      value: `${p.laughExpressionCount} laugh cues`,
      sublabel: `${p.emojisPer100Messages} emojis / 100 msgs`,
    })),
    interpretation:
      ai15?.interpretation ||
      `${(laughChamp || pA)?.name || 'Both participants'} drove lighthearted banter rhythms, keeping overall tone playful without displaying individual lines.`,
    calculationBasis: 'Aggregate count of laughter & playful banter indicators.',
  });

  // 16. The Human Search Engine
  const ai16 = getAI(16);
  const qChamp = pickByMetric(pair, (p) => p.questionCount);
  const card16 = makeCard({
    number: 16,
    act: 3,
    template: 'comparison',
    title: 'The Human Search Engine',
    subtitle: 'Curiosity, questions & quick answers',
    engine: ai16 ? 'HYBRID' : 'JS',
    confidence: ai16?.confidence ?? 0.85,
    mainStat: {
      value: formatNumber(pair.reduce((s, p) => s + p.questionCount, 0)),
      label: qChamp ? `Questions asked · ${qChamp.name} asked ${qChamp.questionCount}` : 'Questions asked',
    },
    highlightedParticipant: ai16?.highlightedParticipant || qChamp?.name || null,
    supportingMetrics: pair.map((p) => ({
      label: p.name,
      value: `${p.questionCount} questions`,
    })),
    interpretation:
      ai16?.interpretation ||
      (qChamp
        ? `${qChamp.name} led curiosity with ${qChamp.questionCount} interrogative prompts.`
        : 'Minimal question activity detected.'),
    calculationBasis: 'Aggregate question frequency without displaying question text.',
  });

  // 17. The Walking Red Flag
  const ai17 = getAI(17);
  const card17 = makeCard({
    number: 17,
    act: 3,
    template: 'personality',
    title: 'The Walking Red Flag',
    subtitle: 'Playful, non-diagnostic texting habits',
    engine: ai17 ? 'HYBRID' : 'JS',
    confidence: ai17?.confidence ?? 0.55,
    isSpeculative: true,
    mainStat: {
      value: ai17?.highlightedParticipant || (delChamp || streakChamp || pA)?.name || 'Both',
      label: 'Playful habit spotlight',
    },
    highlightedParticipant: ai17?.highlightedParticipant || (delChamp || streakChamp)?.name || null,
    supportingMetrics: pair.map((p) => ({
      label: p.name,
      value: `${p.deletedMessages} deleted · ${p.longestDoubleTextStreak}× burst`,
    })),
    interpretation:
      ai17?.interpretation ||
      `Humorously flagged from aggregate streak bursts and deletion counts. Strictly playful — never diagnostic.`,
    calculationBasis: 'Derived from deleted-marker counts, double-text streaks, and late-night timestamps.',
  });

  // 18. The Apology & Forgiveness Department (Aggregate counts only)
  const ai18 = getAI(18);
  const apolTotal = pair.reduce((s, p) => s + p.apologyCount, 0);
  const apolChamp = pickByMetric(pair, (p) => p.apologyCount);
  const card18 = makeCard({
    number: 18,
    act: 3,
    template: 'comparison',
    title: 'The Apology & Forgiveness Department',
    subtitle: 'Aggregate accountability frequency',
    engine: ai18 ? 'HYBRID' : 'JS',
    availability: apolTotal > 0 || ai18 ? 'available' : 'partial',
    confidence: ai18?.confidence ?? 0.75,
    mainStat: {
      value: formatNumber(apolTotal),
      label: apolChamp ? `Apology cues · ${apolChamp.name} leads` : 'Apology cues detected',
    },
    highlightedParticipant: ai18?.highlightedParticipant || apolChamp?.name || null,
    supportingMetrics: pair.map((p) => ({
      label: p.name,
      value: `${p.apologyCount} apology cues`,
    })),
    interpretation:
      ai18?.interpretation ||
      (apolTotal > 0
        ? `${apolChamp?.name} logged ${apolChamp?.apologyCount} accountability cues over the timeline, keeping communication balanced.`
        : 'Very few explicit apology cues appeared in aggregate counts.'),
    calculationBasis: 'Aggregate count of apology-related communication patterns.',
  });

  // 19. The Unspoken Understanding (Category & emoji shorthand, zero chat words)
  const ai19 = getAI(19);
  const card19 = makeCard({
    number: 19,
    act: 3,
    template: 'ranking',
    title: 'The Unspoken Understanding',
    subtitle: 'Dominant interaction categories & reaction shorthand',
    engine: ai19 ? 'HYBRID' : 'JS',
    confidence: ai19?.confidence ?? 0.75,
    mainStat: {
      value: themes[0]?.theme || 'Balanced Rhythm',
      label: themes[0] ? `Top theme (${formatNumber(themes[0].count)} occurrences)` : 'Shared shorthand',
    },
    supportingMetrics: themes.slice(0, 5).map((t) => ({
      label: t.theme,
      value: `${formatNumber(t.count)}×`,
      sublabel: `Active in ${t.monthsActive} month(s)`,
    })),
    chartType: 'bar',
    chartData: themes.slice(0, 5).map((t) => ({ label: t.theme.split(' ')[0], value: t.count })),
    interpretation:
      ai19?.interpretation ||
      `Your shared rhythm leaned strongest toward ${themes[0]?.theme.toLowerCase() || 'consistent daily check-ins'} across ${analytics.activeDays} active days.`,
    calculationBasis: 'Precomputed interaction category frequencies without exposing raw words.',
  });

  // 20. The Unfiltered Hall of Fame (Peak periods & category counts, zero quotes)
  const ai20 = getAI(20);
  const card20 = makeCard({
    number: 20,
    act: 3,
    template: 'quote',
    title: 'The Unfiltered Hall of Fame',
    subtitle: 'Peak activity periods & communication profile',
    engine: ai20 ? 'HYBRID' : 'JS',
    confidence: ai20?.confidence ?? 0.85,
    mainStat: {
      value: analytics.busiestDay ? formatNumber(analytics.busiestDay.count) : formatNumber(analytics.totalMessages),
      label: analytics.busiestDay
        ? `Messages on peak day (${formatDateShort(analytics.busiestDay.date)})`
        : 'Peak period volume',
    },
    supportingMetrics: [
      ...(analytics.peakMonth
        ? [{ label: 'Peak Month', value: `${analytics.peakMonth.label} (${formatNumber(analytics.peakMonth.count)} msgs)` }]
        : []),
      ...themes.slice(0, 3).map((t) => ({
        label: t.theme,
        value: `${formatNumber(t.count)} interactions`,
      })),
    ],
    chartType: 'bar',
    chartData: themes.slice(0, 4).map((t) => ({ label: t.theme.split(' ')[0], value: t.count })),
    interpretation:
      ai20?.interpretation ||
      `Your highest-intensity milestone hit ${analytics.busiestDay?.count || 0} messages on ${formatDateShort(analytics.busiestDay?.date)}, driven primarily by ${themes[0]?.theme.toLowerCase() || 'steady back-and-forth exchanges'}.`,
    calculationBasis: 'Aggregate peak-period statistics and communication category counts.',
  });

  // 21. The Conversation Eras
  const ai21 = getAI(21);
  const aiEras = Array.isArray(ai21?.extra?.eras) ? ai21.extra.eras : null;
  const fallbackEras = analytics.eraComparison.map((e) => ({
    title: e.label,
    period: e.dateRange,
    summary: `${formatNumber(e.totalMessages)} messages · ${e.messagesPerDay}/day · peak at ${formatHourLabel(e.peakHour)}`,
    vibe: `Led by ${e.topSender || 'both'}`,
  }));
  const eras = aiEras || fallbackEras;
  const card21 = makeCard({
    number: 21,
    act: 4,
    template: 'timeline',
    title: 'The Conversation Eras',
    subtitle: 'How your timeline evolved chapter by chapter',
    engine: ai21 ? 'HYBRID' : 'JS',
    availability: eras.length > 0 ? 'available' : 'partial',
    mainStat: {
      value: `${eras.length || analytics.monthlyActivity.length}`,
      label: aiEras ? 'Narrative eras mapped' : 'Distinct chapters analyzed',
    },
    chartType: 'monthly',
    chartData: analytics.monthlyActivity.map((m) => ({ label: m.label, value: m.count })),
    interpretation:
      ai21?.interpretation ||
      `Your chat spanned ${analytics.monthlyActivity.length} calendar months with a peak in ${analytics.peakMonth?.label || 'the middle chapter'}.`,
    calculationBasis: 'Chronological segmentation across early, middle, and recent conversation slices.',
    extra: { eras },
  });

  // 22. The Top 5 Inside Jokes (Anonymous recurring themes & recurrence counts, zero phrases/quotes)
  const ai22 = getAI(22);
  const aiThemes = Array.isArray(ai22?.extra?.themes) ? ai22.extra.themes : null;
  const themeItems =
    aiThemes ||
    themes.slice(0, 5).map((t) => ({
      themeLabel: t.theme,
      categorySummary: `${formatNumber(t.count)}× across ${t.monthsActive} month(s)`,
    }));
  const card22 = makeCard({
    number: 22,
    act: 4,
    template: 'quote',
    title: 'The Top 5 Inside Jokes',
    subtitle: 'Recurring anonymous themes & frequency patterns',
    engine: ai22 ? 'HYBRID' : 'JS',
    availability: themeItems.length > 0 ? 'available' : 'partial',
    confidence: ai22?.confidence ?? 0.65,
    mainStat: {
      value: `${themeItems.length}`,
      label: 'Recurring conversation themes',
    },
    supportingMetrics: themeItems.slice(0, 5).map((t, idx) => ({
      label: `Theme 0${idx + 1}: ${t.themeLabel}`,
      value: t.categorySummary,
    })),
    interpretation:
      ai22?.interpretation ||
      'Grouped recurring banter, late-night check-ins, and shared motifs into anonymous categories without displaying any chat phrases.',
    calculationBasis: 'Aggregate theme-bucket recurrence and monthly spread statistics.',
  });

  // 23. The Emotional Weather Report
  const ai23 = getAI(23);
  const card23 = makeCard({
    number: 23,
    act: 4,
    template: 'timeline',
    title: 'The Emotional Weather Report',
    subtitle: 'Conversational energy & volume over time',
    engine: ai23 ? 'HYBRID' : 'JS',
    confidence: ai23?.confidence ?? 0.7,
    mainStat: {
      value: analytics.busiestDay ? formatNumber(analytics.busiestDay.count) : '0',
      label: analytics.busiestDay
        ? `Peak single-day storm (${formatDateShort(analytics.busiestDay.date)})`
        : 'Conversational cadence',
    },
    chartType: 'monthly',
    chartData: analytics.monthlyActivity.map((m) => ({ label: m.label, value: m.count })),
    interpretation:
      ai23?.interpretation ||
      `Your conversational climate peaked on ${formatDateShort(analytics.busiestDay?.date)} with ${analytics.busiestDay?.count || 0} messages and hit a longest active streak of ${analytics.longestActiveStreakDays} consecutive days.`,
    calculationBasis: 'Monthly volume cadence, peak activity day, and emoji/laugh density trends.',
  });

  // 24. If Your Chat Were a Movie
  const ai24 = getAI(24);
  const movie = ai24?.extra?.movie || {
    title: `${pA?.name || 'Two'} & ${pB?.name || 'One'}: After Midnight`,
    genre: nightTotal > 5 ? 'Late-Night Indie Comedy-Drama' : 'Slice-of-Life Buddy Feature',
    tagline: `${formatNumber(analytics.totalMessages)} messages. ${analytics.activeDays} days. Zero boring scenes.`,
    plot: `Across ${analytics.activeDays} days, ${pA?.name || 'Participant A'} and ${pB?.name || 'Participant B'} turn everyday check-ins, ${formatNumber(analytics.totalMediaMessages)} media drops, and ${analytics.totalSessions} sessions into an unforgettable two-hander.`,
  };
  const card24 = makeCard({
    number: 24,
    act: 4,
    template: 'personality',
    title: 'If Your Chat Were a Movie',
    subtitle: movie.genre,
    engine: ai24 ? 'HYBRID' : 'JS',
    isSpeculative: true,
    confidence: ai24?.confidence ?? 0.65,
    mainStat: {
      value: movie.title,
      label: movie.tagline,
    },
    supportingMetrics: pair.map((p) => ({
      label: p.name,
      value: p.avgWordsPerMessage > 10 ? 'The Storyteller' : 'The Quick-Wit Co-Star',
    })),
    interpretation: movie.plot,
    calculationBasis: 'Creative narrative synthesis grounded in verified aggregate statistics.',
  });

  // 25. The Glow-Up Timeline
  const ai25 = getAI(25);
  const early = analytics.eraComparison[0];
  const recent = analytics.eraComparison[analytics.eraComparison.length - 1];
  const card25 = makeCard({
    number: 25,
    act: 4,
    template: 'timeline',
    title: 'The Glow-Up Timeline',
    subtitle: 'Early chapter vs. recent rhythm',
    engine: ai25 ? 'HYBRID' : 'JS',
    availability: analytics.eraComparison.length >= 2 ? 'available' : 'partial',
    mainStat: {
      value: recent && early ? `${recent.messagesPerDay}/day` : 'Evolving',
      label: early ? `Recent pace vs ${early.messagesPerDay}/day early on` : 'Communication arc',
    },
    chartType: 'eras',
    chartData: analytics.eraComparison.map((e) => ({ label: e.label, value: e.messagesPerDay })),
    supportingMetrics: analytics.eraComparison.map((e) => ({
      label: e.label,
      value: `${e.messagesPerDay} msgs/day`,
      sublabel: `Avg ${e.avgWordsPerMessage} words/msg · Peak ${formatHourLabel(e.peakHour)}`,
    })),
    interpretation:
      ai25?.interpretation ||
      (early && recent
        ? `Your average message length shifted from ${early.avgWordsPerMessage} words early on to ${recent.avgWordsPerMessage} words recently.`
        : 'Need chronological depth across multiple sessions to compare chapters.'),
    calculationBasis: 'Equal-third chronological split comparing message velocity and word length.',
  });

  // 26. Your Shared Personality
  const ai26 = getAI(26);
  const archetypeLabel =
    ai26?.headline ||
    (nightTotal > analytics.totalMessages * 0.15
      ? 'The Midnight Confidants'
      : analytics.totalMediaMessages > analytics.totalTextMessages * 0.2
        ? 'The Visual Storytellers'
        : 'The Effortless Banter Duo');
  const card26 = makeCard({
    number: 26,
    act: 4,
    template: 'personality',
    title: 'Your Shared Personality',
    subtitle: 'Collective conversational archetype',
    engine: ai26 ? 'HYBRID' : 'JS',
    mainStat: {
      value: archetypeLabel,
      label: 'Shared duo identity',
    },
    supportingMetrics: [
      { label: 'Longest Streak', value: `${analytics.longestActiveStreakDays} days` },
      { label: 'Sessions', value: formatNumber(analytics.totalSessions) },
    ],
    interpretation:
      ai26?.interpretation ||
      `Defined by ${analytics.longestActiveStreakDays}-day continuous streaks and a ${pA?.percentageShare || 50}/${pB?.percentageShare || 50} conversational balance.`,
    calculationBasis: 'Synthesized from reply cadence, late-night share, media ratio, and streak length.',
  });

  // 27. The Ultimate Roast Battle
  const ai27 = getAI(27);
  const roastIntensity = APP_CONFIG.groq.roastIntensity;
  const aiRoasts = Array.isArray(ai27?.extra?.roasts) ? ai27.extra.roasts : null;
  const roasts =
    aiRoasts || pair.map((p) => ({ target: p.name, roast: buildPersonalRoast(p, roastIntensity) }));
  const card27 = makeCard({
    number: 27,
    act: 5,
    template: 'quote',
    title: 'The Ultimate Roast Battle',
    subtitle: `Roast intensity: ${roastIntensity.toUpperCase()}`,
    engine: ai27 ? 'HYBRID' : 'JS',
    isSpeculative: true,
    mainStat: {
      value: roastIntensity.toUpperCase(),
      label: 'Selected roast calibration',
    },
    supportingMetrics: roasts.map((r) => ({
      label: r.target,
      value: r.roast,
    })),
    interpretation:
      ai27?.interpretation ||
      'Playful, statistics-backed observations with zero message quotes.',
    calculationBasis: 'Grounded strictly in observed double-text streaks, short-reply rates, and message lengths.',
  });

  // 28. The Most Iconic Moment (Aggregate peak period, zero message text)
  const ai28 = getAI(28);
  const peakMonth = analytics.peakMonth;
  const card28 = makeCard({
    number: 28,
    act: 5,
    template: 'quote',
    title: 'The Most Iconic Moment',
    subtitle: 'Your highest-energy conversation chapter',
    engine: ai28 ? 'HYBRID' : 'JS',
    availability: peakMonth || analytics.busiestDay ? 'available' : 'unavailable',
    mainStat: {
      value: peakMonth ? peakMonth.label : formatDateShort(analytics.busiestDay?.date),
      label: peakMonth
        ? `${formatNumber(peakMonth.count)} messages exchanged in your busiest month`
        : 'Peak activity milestone',
    },
    supportingMetrics: [
      ...(analytics.busiestDay
        ? [
            {
              label: 'Peak Single Day',
              value: `${formatDateShort(analytics.busiestDay.date)} · ${formatNumber(analytics.busiestDay.count)} msgs`,
            },
          ]
        : []),
      ...(analytics.longestSession
        ? [
            {
              label: 'Longest Marathon',
              value: `${formatNumber(analytics.longestSession.messageCount)} msgs in ${formatDurationMinutes(analytics.longestSession.durationMinutes)}`,
            },
          ]
        : []),
    ],
    interpretation:
      ai28?.interpretation ||
      `Your standout chapter peaked in ${peakMonth?.label || 'your busiest period'} with ${formatNumber(peakMonth?.count || analytics.totalMessages)} messages, marking your highest conversational momentum.`,
    calculationBasis: 'Derived from peak monthly volume, busiest day, and longest session aggregates.',
  });

  // 29. Next Year's Predictions
  const ai29 = getAI(29);
  const predictions = Array.isArray(ai29?.extra?.predictions)
    ? ai29.extra.predictions
    : [
        `${(topInitiator || pA)?.name || 'One of you'} will open another ${Math.max(10, Math.round(analytics.totalSessions * 0.6))} fresh threads without warning.`,
        `Your shared streak will beat this year's ${analytics.longestActiveStreakDays}-day record.`,
        `${analytics.topEmojis[0]?.emoji || '😂'} will remain your undisputed emergency reaction.`,
      ];
  const card29 = makeCard({
    number: 29,
    act: 5,
    template: 'personality',
    title: "Next Year's Predictions",
    subtitle: 'Clearly fictional forecasts for the next chapter',
    engine: ai29 ? 'HYBRID' : 'JS',
    isSpeculative: true,
    mainStat: {
      value: '3 Forecasts',
      label: 'Speculative & playful outlook',
    },
    supportingMetrics: predictions.slice(0, 3).map((pred, i) => ({
      label: `Prediction 0${i + 1}`,
      value: pred,
    })),
    interpretation: 'Entertainment-only projections extrapolated playfully from your aggregate habits.',
    calculationBasis: 'Fictional forecasts; never a factual claim or prediction.',
  });

  // 30. The Ultimate Two-Person Wrapped
  const card30 = makeCard({
    number: 30,
    act: 5,
    template: 'big-number',
    title: 'The Ultimate Two-Person Wrapped',
    subtitle: pA && pB ? `${pA.name} × ${pB.name} · WhatsAppWrap Edition` : conversation.title,
    engine: ai01 ? 'HYBRID' : 'JS',
    mainStat: {
      value: formatNumber(analytics.totalMessages),
      label: `${formatNumber(analytics.totalWords)} words · ${analytics.activeDays} active days`,
    },
    supportingMetrics: [
      { label: 'Champion', value: pA ? `${pA.name} (${pA.percentageShare}%)` : '—' },
      {
        label: 'Fastest Reply',
        value: fastestMedian ? `${fastestMedian.name} (${formatDurationMs(fastestMedian.medianResponseTimeMs)})` : 'N/A',
      },
      { label: 'Top Emoji', value: analytics.topEmojis[0]?.emoji || '—' },
      { label: 'Archetype', value: archetypeLabel },
    ],
    interpretation:
      ai01?.headline ||
      `${pA?.name || 'You'} & ${pB?.name || 'Friend'} — ${formatNumber(analytics.totalMessages)} messages of shared history.`,
    calculationBasis: 'Master summary compiled from verified browser-side deterministic analytics.',
  });

  return [
    card01, card02, card03, card04, card05, card06, card07, card08, card09, card10,
    card11, card12, card13, card14, card15, card16, card17, card18, card19, card20,
    card21, card22, card23, card24, card25, card26, card27, card28, card29, card30,
  ];
}
