import { APP_CONFIG } from '@/config/appConfig';
import { GROUP_CARD_DESIGN_MAP } from '@/features/shared/cardDesignSystem';
import {
  formatDateShort,
  formatDurationMs,
  formatHourLabel,
  formatNumber,
  formatPercent,
} from '@/utils/format';
import { buildGroupRoast } from './analysis';

const ACTS = {
  1: 'Act I · Group Identity & Hierarchy',
  2: 'Act II · Member Archetypes & Chaos',
  3: 'Act III · Social Dynamics & Tea',
  4: 'Act IV · Group Lore & Evolution',
  5: 'Act V · Prophecies & Master Receipt',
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
  const design = GROUP_CARD_DESIGN_MAP[number] || {
    layout: 'editorial-poster',
    themeVariant: 'forest-mint',
  };
  return {
    id: `group-${number}`,
    number,
    act,
    actTitle: ACTS[act],
    mode: 'group',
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

function topBy(members, getter) {
  if (!members || members.length === 0) return null;
  const sorted = [...members].sort((a, b) => getter(b) - getter(a));
  return getter(sorted[0]) > 0 ? sorted[0] : null;
}

export function buildGroupDeck({ conversation, analytics, aiInsights = {} }) {
  const members = analytics.participants || [];
  const aiActive = Object.keys(aiInsights).length > 0;
  const themes = analytics.recurringThemes || [];
  const getAI = (num) => aiInsights[`group-${num}`] || null;

  // 01. The Group's Identity Crisis
  const ai30 = getAI(30);
  const card01 = makeCard({
    number: 1,
    act: 1,
    template: 'big-number',
    title: "The Group's Identity Crisis",
    subtitle: `${conversation.title} · ${members.length} members`,
    engine: aiActive ? 'HYBRID' : 'JS',
    mainStat: {
      value: formatNumber(analytics.totalMessages),
      label: 'Total group messages',
    },
    supportingMetrics: [
      { label: 'Active Members', value: formatNumber(members.length) },
      { label: 'Total Words', value: formatNumber(analytics.totalWords) },
      { label: 'Active Days', value: formatNumber(analytics.activeDays) },
      {
        label: 'Date Span',
        value: `${formatDateShort(analytics.firstMessageAt)} – ${formatDateShort(analytics.lastMessageAt)}`,
      },
    ],
    interpretation:
      ai30?.headline ||
      `${members.length} voices generated ${formatNumber(analytics.totalWords)} words across ${analytics.activeDays} active days.`,
    calculationBasis: 'Aggregated across all non-system messages in the group export.',
  });

  // 02. The Most Active Member
  const leader = members[0] || null;
  const card02 = makeCard({
    number: 2,
    act: 1,
    template: 'ranking',
    title: 'The Most Active Member',
    subtitle: 'Top contributors by total message share',
    engine: 'JS',
    availability: members.length > 0 ? 'available' : 'unavailable',
    mainStat: {
      value: leader ? `${leader.percentageShare}%` : '0%',
      label: leader ? `${leader.name} (${formatNumber(leader.totalMessages)} msgs)` : 'No members',
    },
    highlightedParticipant: leader?.name || null,
    supportingMetrics: members.slice(0, 5).map((m, idx) => ({
      label: `#${idx + 1} ${m.name}`,
      value: `${formatNumber(m.totalMessages)} msgs`,
      sublabel: `${m.percentageShare}% · ${m.messagesPerActiveDay}/active day`,
      percentage: m.percentageShare,
    })),
    chartType: 'bar',
    chartData: members.slice(0, 5).map((m) => ({ label: m.name, value: m.totalMessages })),
    interpretation: leader
      ? `${leader.name} accounted for ${leader.percentageShare}% of group traffic across ${leader.activeDays} active days.`
      : 'No active participants found.',
    calculationBasis: 'Ranked by total non-system messages; active-day rate shown for fairness.',
  });

  // 03. The Group's First Responder
  const withResp = members.filter((m) => m.medianResponseTimeMs !== null);
  const firstResponder =
    withResp.length > 0
      ? [...withResp].sort((a, b) => a.medianResponseTimeMs - b.medianResponseTimeMs)[0]
      : null;
  const card03 = makeCard({
    number: 3,
    act: 1,
    template: 'ranking',
    title: "The Group's First Responder",
    subtitle: 'Fastest median turnaround on group messages',
    engine: 'JS',
    availability: withResp.length > 0 ? 'available' : 'unavailable',
    mainStat: {
      value: firstResponder ? formatDurationMs(firstResponder.medianResponseTimeMs) : 'N/A',
      label: firstResponder ? `${firstResponder.name}'s median response` : 'Insufficient reply pairs',
    },
    highlightedParticipant: firstResponder?.name || null,
    supportingMetrics: [...withResp]
      .sort((a, b) => a.medianResponseTimeMs - b.medianResponseTimeMs)
      .slice(0, 5)
      .map((m) => ({
        label: m.name,
        value: formatDurationMs(m.medianResponseTimeMs),
        sublabel: `Avg ${formatDurationMs(m.avgResponseTimeMs)} (${m.responseSampleCount} transitions)`,
      })),
    interpretation: firstResponder
      ? `${firstResponder.name} jumps in fastest with a median transition gap of ${formatDurationMs(firstResponder.medianResponseTimeMs)}.`
      : 'Not enough back-and-forth transitions within 4 hours.',
    calculationBasis: `Measured on consecutive different-sender messages within ${analytics.config.responseTimeCapHours}h.`,
  });

  // 04. The Ghost Member
  const minSpanForGhost = Math.max(1, Math.floor(analytics.totalSpanDays * 0.2));
  const eligibleGhosts = members.filter((m) => m.observedSpanDays >= minSpanForGhost);
  const ghostPool = eligibleGhosts.length > 0 ? eligibleGhosts : members;
  const ghost =
    ghostPool.length > 1
      ? [...ghostPool].sort(
          (a, b) =>
            a.totalMessages / Math.max(1, a.observedSpanDays) -
            b.totalMessages / Math.max(1, b.observedSpanDays)
        )[0]
      : null;
  const card04 = makeCard({
    number: 4,
    act: 1,
    template: 'ranking',
    title: 'The Ghost Member',
    subtitle: 'Lowest normalized daily activity (excluding brand-new joiners)',
    engine: 'JS',
    availability: ghost ? 'available' : 'partial',
    mainStat: {
      value: ghost ? formatNumber(ghost.totalMessages) : 'N/A',
      label: ghost
        ? `${ghost.name} · ${ghost.activeDays} active days over ${ghost.observedSpanDays}d span`
        : 'Need multiple members',
    },
    highlightedParticipant: ghost?.name || null,
    supportingMetrics: [...ghostPool]
      .sort((a, b) => a.totalMessages - b.totalMessages)
      .slice(0, 4)
      .map((m) => ({
        label: m.name,
        value: `${formatNumber(m.totalMessages)} msgs`,
        sublabel: `${m.activeDays} active days · ${m.percentageShare}% share`,
      })),
    interpretation: ghost
      ? `${ghost.name} averaged ${(ghost.totalMessages / Math.max(1, ghost.observedSpanDays)).toFixed(2)} msgs/day across their ${ghost.observedSpanDays}-day span.`
      : 'All members had comparable presence.',
    calculationBasis: 'Normalized by each member’s observed span between first and last sent message.',
  });

  // 05. The Midnight Madness
  const nightTotal = members.reduce((s, m) => s + m.nightOwlMessages, 0);
  const nightChamp = topBy(members, (m) => m.nightOwlMessages);
  const card05 = makeCard({
    number: 5,
    act: 1,
    template: 'timeline',
    title: 'The Midnight Madness',
    subtitle: 'After-hours chaos between 12 AM and 5 AM',
    engine: 'JS',
    availability: nightTotal > 0 ? 'available' : 'partial',
    mainStat: {
      value: formatNumber(nightTotal),
      label: nightChamp ? `Late-night msgs · ${nightChamp.name} leads` : 'Late-night messages',
    },
    highlightedParticipant: nightChamp?.name || null,
    chartType: 'hourly',
    chartData: analytics.hourlyActivity.map((h) => ({ label: h.label, value: h.count, hour: h.hour })),
    supportingMetrics: [...members]
      .sort((a, b) => b.nightOwlMessages - a.nightOwlMessages)
      .slice(0, 4)
      .map((m) => ({
        label: m.name,
        value: `${formatNumber(m.nightOwlMessages)} night msgs`,
        sublabel: `${m.earlyBirdMessages} early bird (5–9 AM)`,
      })),
    interpretation:
      nightTotal > 0
        ? `${nightChamp?.name} led the 2 AM shift with ${nightChamp?.nightOwlMessages} after-midnight messages.`
        : 'No after-midnight messages recorded — unusually disciplined sleep habits.',
    calculationBasis: 'Messages sent between 00:00 and 04:59 local timestamp.',
  });

  // 06. The Conversation Hijacker
  const reviverEntries = Object.entries(analytics.reviverCounts || {}).sort((a, b) => b[1] - a[1]);
  const topReviverName = reviverEntries[0]?.[0] || null;
  const hijacker = topBy(members, (m) => m.sessionsInitiated + m.longestDoubleTextStreak);
  const card06 = makeCard({
    number: 6,
    act: 1,
    template: 'ranking',
    title: 'The Conversation Hijacker',
    subtitle: 'Steers the group back online after quiet spells',
    engine: 'JS',
    mainStat: {
      value: topReviverName || hijacker?.name || 'Balanced',
      label: topReviverName
        ? `Revived ${reviverEntries[0][1]} quiet spells (4h+)`
        : 'Session opener & topic shifter',
    },
    highlightedParticipant: topReviverName || hijacker?.name || null,
    supportingMetrics: members.slice(0, 5).map((m) => ({
      label: m.name,
      value: `${analytics.reviverCounts[m.name] || 0} revivals`,
      sublabel: `${m.sessionsInitiated} session starts · ${m.longestDoubleTextStreak}× burst`,
    })),
    interpretation: `${topReviverName || hijacker?.name} repeatedly snapped the chat out of silence to kick off fresh sessions.`,
    calculationBasis: 'Counted messages sent immediately following a 4+ hour silence gap.',
  });

  // 07. The Group's Biggest Yapper
  const yapper = topBy(members, (m) => m.totalWords);
  const card07 = makeCard({
    number: 7,
    act: 2,
    template: 'ranking',
    title: "The Group's Biggest Yapper",
    subtitle: 'Ranked by total words & burst streaks',
    engine: 'JS',
    mainStat: {
      value: yapper ? formatNumber(yapper.totalWords) : '0',
      label: yapper ? `Words typed by ${yapper.name}` : 'No words recorded',
    },
    highlightedParticipant: yapper?.name || null,
    chartType: 'bar',
    chartData: [...members]
      .sort((a, b) => b.totalWords - a.totalWords)
      .slice(0, 5)
      .map((m) => ({ label: m.name, value: m.totalWords })),
    supportingMetrics: [...members]
      .sort((a, b) => b.totalWords - a.totalWords)
      .slice(0, 4)
      .map((m) => ({
        label: m.name,
        value: `${formatNumber(m.totalWords)} words`,
        sublabel: `Max streak: ${m.longestDoubleTextStreak}× · ${m.avgWordsPerMessage} words/msg`,
      })),
    interpretation: yapper
      ? `${yapper.name} contributed ${formatNumber(yapper.totalWords)} words (${yapper.avgWordsPerMessage}/msg) and peaked at ${yapper.longestDoubleTextStreak} consecutive messages.`
      : 'No text words found.',
    calculationBasis: 'Total word count across text messages (excluding media placeholders).',
  });

  // 08. The One-Word Wonder
  const shorty = topBy(
    members.filter((m) => m.textMessages >= 3),
    (m) => m.shortResponseRate
  );
  const card08 = makeCard({
    number: 8,
    act: 2,
    template: 'ranking',
    title: 'The One-Word Wonder',
    subtitle: 'Masters of ultra-minimalist replies (≤2 words)',
    engine: 'JS',
    availability: shorty ? 'available' : 'partial',
    mainStat: {
      value: shorty ? formatPercent(shorty.shortResponseRate * 100, 0) : '0%',
      label: shorty ? `${shorty.name}'s short-reply rate` : 'Insufficient text sample',
    },
    highlightedParticipant: shorty?.name || null,
    supportingMetrics: [...members]
      .sort((a, b) => b.shortResponseRate - a.shortResponseRate)
      .slice(0, 5)
      .map((m) => ({
        label: m.name,
        value: formatPercent(m.shortResponseRate * 100, 0),
        sublabel: `${m.shortResponseCount} of ${m.textMessages} text msgs`,
      })),
    interpretation: shorty
      ? `${shorty.name} kept ${formatPercent(shorty.shortResponseRate * 100, 0)} of text replies to 2 words or fewer.`
      : 'Everyone wrote multi-word responses.',
    calculationBasis: 'Ratio of text messages containing 1–2 words to total text messages per sender.',
  });

  // 09. The Emoji Language
  const laughChamp = topBy(members, (m) => m.laughExpressionCount);
  const card09 = makeCard({
    number: 9,
    act: 2,
    template: 'ranking',
    title: 'The Emoji Language',
    subtitle: 'Group reaction DNA & laugh density',
    engine: 'JS',
    availability: analytics.topEmojis.length > 0 ? 'available' : 'partial',
    mainStat: {
      value: analytics.topEmojis[0]?.emoji || '—',
      label: analytics.topEmojis[0]
        ? `Most used emoji (${formatNumber(analytics.topEmojis[0].count)}×)`
        : 'No emojis detected',
    },
    highlightedParticipant: laughChamp?.name || null,
    chartType: 'bar',
    chartData: analytics.topEmojis.slice(0, 6).map((e) => ({ label: e.emoji, value: e.count })),
    supportingMetrics: members.slice(0, 4).map((m) => ({
      label: m.name,
      value: m.topEmojis.slice(0, 3).map((e) => e.emoji).join(' ') || '—',
      sublabel: `${m.emojisPer100Messages}/100 msgs · ${m.laughExpressionCount} laughs`,
    })),
    interpretation: laughChamp
      ? `${laughChamp.name} led group laughter (${laughChamp.laughExpressionCount} laugh expressions), anchored by ${analytics.topEmojis.slice(0, 3).map((e) => e.emoji).join(' ')}.`
      : 'Emoji usage was light across this group.',
    calculationBasis: 'Unicode emoji extraction plus laughter expression detection across text messages.',
  });

  // 10. The Deleted Message Conspiracy
  const delChamp = topBy(members, (m) => m.deletedMessages);
  const card10 = makeCard({
    number: 10,
    act: 2,
    template: 'big-number',
    title: 'The Deleted Message Conspiracy',
    subtitle: 'Deleted-message marker counts',
    engine: 'JS',
    availability: analytics.totalDeletedMessages > 0 ? 'available' : 'partial',
    mainStat: {
      value: formatNumber(analytics.totalDeletedMessages),
      label: delChamp ? `Deleted markers · ${delChamp.name} leads` : 'Deleted message markers',
    },
    highlightedParticipant: delChamp?.name || null,
    supportingMetrics: [...members]
      .sort((a, b) => b.deletedMessages - a.deletedMessages)
      .slice(0, 4)
      .map((m) => ({
        label: m.name,
        value: `${m.deletedMessages} deleted`,
      })),
    interpretation:
      analytics.totalDeletedMessages > 0
        ? `${delChamp?.name} triggered ${delChamp?.deletedMessages} deleted-message markers. WhatsAppWrap never recovers or displays message contents.`
        : 'Zero deleted-message markers appear in this group export.',
    calculationBasis: 'Counted explicit WhatsApp deleted-message markers attributed to senders.',
  });

  // 11. The Link & Media Supplier (Category counts only)
  const linkTotal = members.reduce((s, m) => s + m.linkCount, 0);
  const supplier = topBy(members, (m) => m.linkCount + m.mediaMessages);
  const linkCats = analytics.linkCategories || [];
  const card11 = makeCard({
    number: 11,
    act: 2,
    template: 'ranking',
    title: 'The Link & Media Supplier',
    subtitle: 'Aggregate link categories & media sharing',
    engine: 'JS',
    availability: linkTotal + analytics.totalMediaMessages > 0 ? 'available' : 'partial',
    mainStat: {
      value: formatNumber(linkTotal + analytics.totalMediaMessages),
      label: supplier ? `Links + media · ${supplier.name} leads` : 'Total links & media',
    },
    highlightedParticipant: supplier?.name || null,
    chartType: 'bar',
    chartData: linkCats.slice(0, 5).map((d) => ({ label: d.category, value: d.count })),
    supportingMetrics: [...members]
      .sort((a, b) => b.linkCount + b.mediaMessages - (a.linkCount + a.mediaMessages))
      .slice(0, 5)
      .map((m) => ({
        label: m.name,
        value: `${m.linkCount} links · ${m.mediaMessages} media`,
      })),
    interpretation:
      linkCats.length > 0
        ? `Top link category shared: ${linkCats[0].category} (${linkCats[0].count}×).`
        : `${supplier?.name || 'Members'} supplied ${analytics.totalMediaMessages} media drops.`,
    calculationBasis: 'Aggregate counts of URL categories and media placeholder messages.',
  });

  // 12. The Voice Note Department
  const vnTotal = members.reduce(
    (s, m) => s + (m.mediaBreakdown.voice_note || 0) + (m.mediaBreakdown.audio || 0),
    0
  );
  const vnChamp = topBy(members, (m) => (m.mediaBreakdown.voice_note || 0) + (m.mediaBreakdown.audio || 0));
  const card12 = makeCard({
    number: 12,
    act: 2,
    template: 'ranking',
    title: 'The Voice Note Department',
    subtitle: 'Audio & voice-note contributors',
    engine: 'JS',
    availability: vnTotal > 0 ? 'available' : 'partial',
    mainStat: {
      value: formatNumber(vnTotal),
      label: vnChamp ? `Voice/audio notes · ${vnChamp.name} leads` : 'Identifiable voice/audio placeholders',
    },
    highlightedParticipant: vnChamp?.name || null,
    supportingMetrics: members.slice(0, 5).map((m) => ({
      label: m.name,
      value: `${m.mediaBreakdown.voice_note + m.mediaBreakdown.audio} voice`,
      sublabel: `${m.mediaBreakdown.image} img · ${m.mediaBreakdown.sticker} stickers`,
    })),
    interpretation:
      vnTotal > 0
        ? `${vnChamp?.name} led voice-note dispatches (${vnChamp.mediaBreakdown.voice_note + vnChamp.mediaBreakdown.audio}).`
        : 'No distinct voice-note placeholders detected in this export.',
    calculationBasis: 'Detected voice/audio placeholder counts where preserved by the export.',
  });

  // 13. The Group Therapist
  const ai13 = getAI(13);
  const therapist = topBy(members, (m) => m.supportCount);
  const card13 = makeCard({
    number: 13,
    act: 3,
    template: 'personality',
    title: 'The Group Therapist',
    subtitle: 'Emotional check-ins and steady advice',
    engine: ai13 ? 'HYBRID' : 'JS',
    confidence: ai13?.confidence ?? (therapist ? 0.65 : 0.4),
    mainStat: {
      value: ai13?.highlightedParticipant || therapist?.name || leader?.name || 'Balanced',
      label: 'Support & reassurance lead',
    },
    highlightedParticipant: ai13?.highlightedParticipant || therapist?.name || null,
    supportingMetrics: [...members]
      .sort((a, b) => b.supportCount - a.supportCount)
      .slice(0, 4)
      .map((m) => ({ label: m.name, value: `${m.supportCount} supportive cues` })),
    interpretation:
      ai13?.interpretation ||
      (therapist
        ? `${therapist.name} showed the strongest pattern of supportive interaction cues.`
        : 'Supportive patterns were distributed evenly across the group.'),
    calculationBasis: 'Aggregate supportive interaction-cue counts.',
  });

  // 14. The Main Character Syndrome
  const ai14 = getAI(14);
  const mc = topBy(members, (m) => m.longestDoubleTextStreak + m.avgMessagesPerTurn * 2);
  const card14 = makeCard({
    number: 14,
    act: 3,
    template: 'personality',
    title: 'The Main Character Syndrome',
    subtitle: 'Commanding multi-message streaks across threads',
    engine: ai14 ? 'HYBRID' : 'JS',
    confidence: ai14?.confidence ?? 0.6,
    mainStat: {
      value: ai14?.highlightedParticipant || mc?.name || 'Shared',
      label: 'Spotlight magnet',
    },
    highlightedParticipant: ai14?.highlightedParticipant || mc?.name || null,
    interpretation:
      ai14?.interpretation ||
      `${(mc || leader)?.name || 'One member'} repeatedly commanded multi-message runs when driving group momentum.`,
    calculationBasis: 'Derived from consecutive-turn bursts and participation share.',
  });

  // 15. The Professional Instigator (Aggregate frequency only, zero quotes)
  const ai15 = getAI(15);
  const instigator = topBy(members, (m) => m.instigationCount + m.questionCount * 0.25);
  const card15 = makeCard({
    number: 15,
    act: 3,
    template: 'quote',
    title: 'The Professional Instigator',
    subtitle: 'Aggregate debate & discussion initiation',
    engine: ai15 ? 'HYBRID' : 'JS',
    confidence: ai15?.confidence ?? 0.6,
    mainStat: {
      value: ai15?.highlightedParticipant || instigator?.name || 'Balanced',
      label: 'Debate & topic catalyst',
    },
    highlightedParticipant: ai15?.highlightedParticipant || instigator?.name || null,
    supportingMetrics: [...members]
      .sort((a, b) => b.instigationCount + b.questionCount - (a.instigationCount + a.questionCount))
      .slice(0, 4)
      .map((m) => ({
        label: m.name,
        value: `${m.instigationCount} debate cues · ${m.questionCount} prompts`,
      })),
    interpretation:
      ai15?.interpretation ||
      `${instigator?.name || 'Active members'} triggered the highest rate of group debate and question threads.`,
    calculationBasis: 'Aggregate debate prompts and interrogative initiation counts.',
  });

  // 16. The Group's Human Google
  const ai16 = getAI(16);
  const qChamp = topBy(members, (m) => m.questionCount);
  const card16 = makeCard({
    number: 16,
    act: 3,
    template: 'ranking',
    title: "The Group's Human Google",
    subtitle: 'Aggregate question frequency across members',
    engine: ai16 ? 'HYBRID' : 'JS',
    confidence: ai16?.confidence ?? 0.8,
    mainStat: {
      value: formatNumber(members.reduce((s, m) => s + m.questionCount, 0)),
      label: qChamp ? `Questions asked · ${qChamp.name} leads (${qChamp.questionCount})` : 'Total group questions',
    },
    highlightedParticipant: ai16?.highlightedParticipant || qChamp?.name || null,
    supportingMetrics: [...members]
      .sort((a, b) => b.questionCount - a.questionCount)
      .slice(0, 4)
      .map((m) => ({ label: m.name, value: `${m.questionCount} questions` })),
    interpretation:
      ai16?.interpretation ||
      `${qChamp?.name || 'The group'} led group curiosity with ${qChamp?.questionCount || 0} question prompts.`,
    calculationBasis: 'Aggregate question counts without displaying message text.',
  });

  // 17. The Walking Red Flag
  const ai17 = getAI(17);
  const flakeOrDel = topBy(members, (m) => m.deletedMessages * 2 + m.planningCount + m.nightOwlMessages * 0.2);
  const card17 = makeCard({
    number: 17,
    act: 3,
    template: 'personality',
    title: 'The Walking Red Flag',
    subtitle: 'Playful, non-diagnostic member quirks',
    engine: ai17 ? 'HYBRID' : 'JS',
    isSpeculative: true,
    confidence: ai17?.confidence ?? 0.55,
    mainStat: {
      value: ai17?.highlightedParticipant || flakeOrDel?.name || 'Collective',
      label: 'Playful habit award',
    },
    highlightedParticipant: ai17?.highlightedParticipant || flakeOrDel?.name || null,
    interpretation:
      ai17?.interpretation ||
      `Playfully flagged from aggregate late-night bursts, deletion counts, and schedule-change frequencies. Never diagnostic.`,
    calculationBasis: 'Weighted deleted markers, late-night bursts, and reschedule counts.',
  });

  // 18. The Apology Department (Aggregate counts only)
  const ai18 = getAI(18);
  const apolTotal = members.reduce((s, m) => s + m.apologyCount, 0);
  const apolChamp = topBy(members, (m) => m.apologyCount);
  const card18 = makeCard({
    number: 18,
    act: 3,
    template: 'ranking',
    title: 'The Apology Department',
    subtitle: 'Aggregate accountability & peace-making frequency',
    engine: ai18 ? 'HYBRID' : 'JS',
    availability: apolTotal > 0 || ai18 ? 'available' : 'partial',
    confidence: ai18?.confidence ?? 0.75,
    mainStat: {
      value: formatNumber(apolTotal),
      label: apolChamp ? `Apology cues · ${apolChamp.name} leads` : 'Apology cues logged',
    },
    highlightedParticipant: ai18?.highlightedParticipant || apolChamp?.name || null,
    supportingMetrics: [...members]
      .sort((a, b) => b.apologyCount - a.apologyCount)
      .slice(0, 4)
      .map((m) => ({ label: m.name, value: `${m.apologyCount} apology cues` })),
    interpretation:
      ai18?.interpretation ||
      (apolTotal > 0
        ? `${apolChamp?.name} recorded ${apolChamp?.apologyCount} accountability cues across the group timeline.`
        : 'Very few apology cues appeared in aggregate counts.'),
    calculationBasis: 'Aggregate apology-cue frequency without displaying message text.',
  });

  // 19. The Silent Observers
  const ai19 = getAI(19);
  const topPair = analytics.topInteractionPair;
  const silentObserver =
    members.length > 2
      ? [...members].sort((a, b) => a.messagesPerActiveDay - b.messagesPerActiveDay)[0]
      : null;
  const card19 = makeCard({
    number: 19,
    act: 3,
    template: 'personality',
    title: 'The Silent Observers',
    subtitle: 'Low-volume lurkers & adjacency duo dynamics',
    engine: ai19 ? 'HYBRID' : 'JS',
    confidence: ai19?.confidence ?? 0.7,
    mainStat: {
      value: silentObserver?.name || 'Observed',
      label: topPair
        ? `Strongest adjacency pair: ${topPair.participantA} ↔ ${topPair.participantB} (${topPair.shareOfTransitions}%)`
        : 'Observational presence',
    },
    highlightedParticipant: ai19?.highlightedParticipant || silentObserver?.name || null,
    supportingMetrics: [
      ...(topPair
        ? [
            {
              label: 'Top Adjacency Pair (Estimated)',
              value: `${topPair.participantA} ↔ ${topPair.participantB}`,
              sublabel: `${topPair.bidirectionalCount} adjacent turns (${topPair.quickReplyCount} within 15m)`,
            },
          ]
        : []),
      ...[...members]
        .sort((a, b) => a.messagesPerActiveDay - b.messagesPerActiveDay)
        .slice(0, 3)
        .map((m) => ({
          label: m.name,
          value: `${m.messagesPerActiveDay} msgs/active day`,
        })),
    ],
    interpretation:
      ai19?.interpretation ||
      `${silentObserver?.name || 'Quiet members'} chimed in selectively while ${topPair ? `${topPair.participantA} & ${topPair.participantB}` : 'top speakers'} drove back-and-forth transitions. Adjacency is estimated from message order.`,
    calculationBasis: 'Normalized msgs/active day plus adjacency-based turn transitions.',
  });

  // 20. The Unfiltered Hall of Fame (Peak periods & category breakdown, zero quotes)
  const ai20 = getAI(20);
  const card20 = makeCard({
    number: 20,
    act: 3,
    template: 'quote',
    title: 'The Unfiltered Hall of Fame',
    subtitle: 'Peak activity milestones & group communication categories',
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
        value: `${formatNumber(t.count)}×`,
      })),
    ],
    chartType: 'bar',
    chartData: themes.slice(0, 4).map((t) => ({ label: t.theme.split(' ')[0], value: t.count })),
    interpretation:
      ai20?.interpretation ||
      `The group reached its peak burst on ${formatDateShort(analytics.busiestDay?.date)} with ${analytics.busiestDay?.count || 0} messages, led by ${themes[0]?.theme.toLowerCase() || 'high-velocity banter'}.`,
    calculationBasis: 'Aggregate peak-day counts and precomputed interaction categories.',
  });

  // 21. The Group's Monthly Eras
  const ai21 = getAI(21);
  const aiEras = Array.isArray(ai21?.extra?.eras) ? ai21.extra.eras : null;
  const eras =
    aiEras ||
    analytics.eraComparison.map((e) => ({
      title: e.label,
      period: e.dateRange,
      summary: `${formatNumber(e.totalMessages)} messages · ${e.messagesPerDay}/day · led by ${e.topSender || 'group'}`,
      vibe: `Peak at ${formatHourLabel(e.peakHour)}`,
    }));
  const card21 = makeCard({
    number: 21,
    act: 4,
    template: 'timeline',
    title: "The Group's Monthly Eras",
    subtitle: 'Volume spikes & group phases over time',
    engine: ai21 ? 'HYBRID' : 'JS',
    mainStat: {
      value: `${analytics.monthlyActivity.length}`,
      label: analytics.busiestDay
        ? `Months active · Peak day ${formatDateShort(analytics.busiestDay.date)} (${analytics.busiestDay.count} msgs)`
        : 'Months of group history',
    },
    chartType: 'monthly',
    chartData: analytics.monthlyActivity.map((m) => ({ label: m.label, value: m.count })),
    interpretation:
      ai21?.interpretation ||
      `Activity crested on ${formatDateShort(analytics.busiestDay?.date)} with ${analytics.busiestDay?.count || 0} messages in 24 hours.`,
    calculationBasis: 'Monthly message counts and chronological chapter segmentation.',
    extra: { eras },
  });

  // 22. Top 5 Recurring Lore (Anonymous theme labels & monthly recurrence, zero verbatim phrases)
  const ai22 = getAI(22);
  const aiThemes = Array.isArray(ai22?.extra?.themes) ? ai22.extra.themes : null;
  const loreThemes =
    aiThemes ||
    themes.slice(0, 5).map((t) => ({
      themeLabel: t.theme,
      categorySummary: `${formatNumber(t.count)}× across ${t.monthsActive} month(s)`,
    }));
  const card22 = makeCard({
    number: 22,
    act: 4,
    template: 'quote',
    title: 'Top 5 Recurring Lore',
    subtitle: 'Repeated group themes & monthly recurrence',
    engine: ai22 ? 'HYBRID' : 'JS',
    availability: loreThemes.length > 0 ? 'available' : 'partial',
    confidence: ai22?.confidence ?? 0.65,
    mainStat: {
      value: `${loreThemes.length}`,
      label: 'Recurring group themes',
    },
    supportingMetrics: loreThemes.slice(0, 5).map((t, i) => ({
      label: `Theme 0${i + 1}: ${t.themeLabel}`,
      value: t.categorySummary,
    })),
    interpretation:
      ai22?.interpretation ||
      'Summarizes recurring group interaction themes and monthly cadence without exposing chat phrases.',
    calculationBasis: 'Aggregate topic-category recurrence across calendar months.',
  });

  // 23. The Collective Toxic Trait
  const ai23 = getAI(23);
  const avgShort =
    members.length > 0
      ? members.reduce((s, m) => s + m.shortResponseRate, 0) / members.length
      : 0;
  const trait =
    ai23?.headline ||
    (nightTotal > analytics.totalMessages * 0.15
      ? 'Refusing to sleep before 2 AM'
      : analytics.totalDeletedMessages >= 3
        ? 'High-frequency message unsending'
        : avgShort > 0.35
          ? 'Ultra-brief replies to multi-paragraph plans'
          : 'Turning simple plans into multi-round debates');
  const card23 = makeCard({
    number: 23,
    act: 4,
    template: 'personality',
    title: 'The Collective Toxic Trait',
    subtitle: 'Shared group habit everyone enables',
    engine: ai23 ? 'HYBRID' : 'JS',
    isSpeculative: true,
    mainStat: {
      value: trait,
      label: 'Group-wide signature quirk',
    },
    interpretation:
      ai23?.interpretation ||
      `Playfully observed from ${nightTotal} late-night texts, ${analytics.totalDeletedMessages} deletions, and ${Math.round(avgShort * 100)}% ultra-short replies.`,
    calculationBasis: 'Composite observation of late-night share, deletion rate, and reply brevity.',
  });

  // 24. If This Group Were a TV Show
  const ai24 = getAI(24);
  const show = ai24?.extra?.movie || {
    title: `${conversation.title}: Season ${Math.max(1, analytics.monthlyActivity.length)}`,
    genre: 'Ensemble Friend/Team Sitcom',
    tagline: `${members.length} characters. ${formatNumber(analytics.totalMessages)} interactions. Zero plot discipline.`,
    plot: `Featuring ${members.slice(0, 3).map((m) => m.name).join(', ')} — a high-velocity ensemble navigating ${analytics.totalSessions} episodes of fast banter and late-night bursts.`,
  };
  const card24 = makeCard({
    number: 24,
    act: 4,
    template: 'personality',
    title: 'If This Group Were a TV Show',
    subtitle: show.genre,
    engine: ai24 ? 'HYBRID' : 'JS',
    isSpeculative: true,
    mainStat: {
      value: show.title,
      label: show.tagline,
    },
    supportingMetrics: members.slice(0, 4).map((m, i) => ({
      label: m.name,
      value: i === 0 ? 'Lead Narrator' : m.nightOwlMessages > 2 ? '2 AM Wildcard' : 'Comic Relief',
    })),
    interpretation: show.plot,
    calculationBasis: 'Fictional ensemble concept inspired by real participation metrics.',
  });

  // 25. Villain Arc vs. Glow-Up
  const ai25 = getAI(25);
  const early = analytics.eraComparison[0];
  const recent = analytics.eraComparison[analytics.eraComparison.length - 1];
  const card25 = makeCard({
    number: 25,
    act: 4,
    template: 'timeline',
    title: 'Villain Arc vs. Glow-Up',
    subtitle: 'How the group energy shifted from early to recent',
    engine: ai25 ? 'HYBRID' : 'JS',
    availability: analytics.eraComparison.length >= 2 ? 'available' : 'partial',
    chartType: 'eras',
    chartData: analytics.eraComparison.map((e) => ({ label: e.label, value: e.messagesPerDay })),
    mainStat: {
      value: recent && early ? `${recent.messagesPerDay}/day` : 'Evolving',
      label: early ? `Recent velocity vs ${early.messagesPerDay}/day initially` : 'Group trajectory',
    },
    supportingMetrics: analytics.eraComparison.map((e) => ({
      label: e.label,
      value: `${e.messagesPerDay} msgs/day`,
      sublabel: `Top voice: ${e.topSender || '—'} · Avg ${e.avgWordsPerMessage} words`,
    })),
    interpretation:
      ai25?.interpretation ||
      (early && recent
        ? `Leadership shifted from ${early.topSender || 'early starters'} to ${recent.topSender || 'recent voices'} as daily velocity moved to ${recent.messagesPerDay} msgs/day.`
        : 'Not enough chronological depth for multi-era comparison.'),
    calculationBasis: 'Three-part chronological velocity and word-length comparison.',
  });

  // 26. The Group Chaos Scorecard
  const ai26 = getAI(26);
  const burstMax = topBy(members, (m) => m.longestDoubleTextStreak)?.longestDoubleTextStreak || 0;
  const chaosScore = Math.min(
    100,
    Math.round(
      (nightTotal / Math.max(1, analytics.totalMessages)) * 120 +
        Math.min(35, burstMax * 4) +
        Math.min(30, analytics.longestActiveStreakDays * 2) +
        18
    )
  );
  const card26 = makeCard({
    number: 26,
    act: 4,
    template: 'big-number',
    title: 'The Group Chaos Scorecard',
    subtitle: 'Composite index of velocity, bursts & late-night energy',
    engine: ai26 ? 'HYBRID' : 'JS',
    mainStat: {
      value: `${chaosScore}/100`,
      label:
        chaosScore >= 70
          ? 'Certified High-Voltage Chaos'
          : chaosScore >= 45
            ? 'Balanced Banter'
            : 'Calm & Curated',
    },
    supportingMetrics: [
      { label: 'Max Burst Streak', value: `${burstMax}×` },
      { label: 'Longest Daily Streak', value: `${analytics.longestActiveStreakDays} days` },
      { label: 'Late-Night Share', value: formatPercent((nightTotal / Math.max(1, analytics.totalMessages)) * 100) },
      { label: 'Quiet Spells (4h+)', value: formatNumber(analytics.quietPeriods.length) },
    ],
    interpretation:
      ai26?.interpretation ||
      `Scored ${chaosScore}/100 based on consecutive burst streaks, after-hours frequency, and daily continuity.`,
    calculationBasis: 'Deterministic composite of burst streak, night-owl share, and active streak length.',
  });

  // 27. Roast Roulette
  const ai27 = getAI(27);
  const roastIntensity = APP_CONFIG.groq.roastIntensity;
  const aiRoasts = Array.isArray(ai27?.extra?.roasts) ? ai27.extra.roasts : null;
  const roasts =
    aiRoasts || members.slice(0, 5).map((m) => ({ target: m.name, roast: buildGroupRoast(m, roastIntensity) }));
  const card27 = makeCard({
    number: 27,
    act: 5,
    template: 'quote',
    title: 'Roast Roulette',
    subtitle: `Member roasts (${roastIntensity.toUpperCase()} intensity)`,
    engine: ai27 ? 'HYBRID' : 'JS',
    isSpeculative: true,
    mainStat: {
      value: `${roasts.length} Roasts`,
      label: `Calibrated to ${roastIntensity}`,
    },
    supportingMetrics: roasts.map((r) => ({ label: r.target, value: r.roast })),
    interpretation:
      ai27?.interpretation ||
      'Lighthearted observations grounded strictly in aggregate texting habits.',
    calculationBasis: 'Generated from observed word counts, short-reply rates, and burst streaks.',
  });

  // 28. The Silent MVP
  const ai28 = getAI(28);
  const nonTop = members.length > 1 ? members.slice(1) : members;
  const silentMvp =
    topBy(nonTop, (m) => m.avgWordsPerMessage + m.supportCount * 5 + m.mediaMessages * 0.5) || leader;
  const card28 = makeCard({
    number: 28,
    act: 5,
    template: 'personality',
    title: 'The Silent MVP',
    subtitle: 'High-value contributions without hogging the mic',
    engine: ai28 ? 'HYBRID' : 'JS',
    mainStat: {
      value: ai28?.highlightedParticipant || silentMvp?.name || 'Team Effort',
      label: silentMvp
        ? `${silentMvp.avgWordsPerMessage} words/msg · ${silentMvp.mediaMessages} media drops`
        : 'Quiet backbone',
    },
    highlightedParticipant: ai28?.highlightedParticipant || silentMvp?.name || null,
    interpretation:
      ai28?.interpretation ||
      `${silentMvp?.name || 'This member'} delivered high-signal contributions and steady presence without dominating total volume.`,
    calculationBasis: 'Scored on non-#1 volume members by average word depth, support cues, and media value.',
  });

  // 29. Next Year's Group Prophecies
  const ai29 = getAI(29);
  const prophecies = Array.isArray(ai29?.extra?.predictions)
    ? ai29.extra.predictions
    : [
        `${leader?.name || 'The top contributor'} will cross ${formatNumber(Math.max(100, (leader?.totalMessages || 50) * 2))} cumulative messages.`,
        `${topPair ? `${topPair.participantA} & ${topPair.participantB}` : 'The core duo'} will keep carrying the group's fastest reply chain.`,
        `Group coordination surges will still account for double-digit bursts before every meetup.`,
      ];
  const card29 = makeCard({
    number: 29,
    act: 5,
    template: 'personality',
    title: "Next Year's Group Prophecies",
    subtitle: 'Playful fictional forecasts for the chat',
    engine: ai29 ? 'HYBRID' : 'JS',
    isSpeculative: true,
    mainStat: {
      value: '3 Prophecies',
      label: 'Entertainment-only outlook',
    },
    supportingMetrics: prophecies.slice(0, 3).map((p, i) => ({
      label: `Prophecy 0${i + 1}`,
      value: p,
    })),
    interpretation: 'Fictional, playful predictions derived from current group momentum.',
    calculationBasis: 'Speculative storytelling; clearly labeled as fictional.',
  });

  // 30. The Master Wrapped Receipt
  const card30 = makeCard({
    number: 30,
    act: 5,
    template: 'big-number',
    title: 'The Master Wrapped Receipt',
    subtitle: `${conversation.title} · WhatsAppWrap Group Edition`,
    engine: ai30 ? 'HYBRID' : 'JS',
    mainStat: {
      value: formatNumber(analytics.totalMessages),
      label: `${members.length} members · ${formatNumber(analytics.totalWords)} words · ${analytics.activeDays} days`,
    },
    supportingMetrics: [
      { label: 'Top Contributor', value: leader ? `${leader.name} (${leader.percentageShare}%)` : '—' },
      { label: 'Chaos Score', value: `${chaosScore}/100` },
      { label: 'Top Emoji', value: analytics.topEmojis[0]?.emoji || '—' },
      {
        label: 'Top Duo (Adjacency)',
        value: topPair ? `${topPair.participantA} & ${topPair.participantB}` : '—',
      },
    ],
    interpretation:
      ai30?.headline ||
      `${conversation.title}: ${formatNumber(analytics.totalMessages)} messages across ${analytics.activeDays} active days.`,
    calculationBasis: 'Compiled from verified deterministic browser analytics.',
  });

  return [
    card01, card02, card03, card04, card05, card06, card07, card08, card09, card10,
    card11, card12, card13, card14, card15, card16, card17, card18, card19, card20,
    card21, card22, card23, card24, card25, card26, card27, card28, card29, card30,
  ];
}
