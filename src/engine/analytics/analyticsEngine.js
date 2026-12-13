import { DEFAULT_ANALYTICS_CONFIG } from '@/utils/constants';
import { formatHourLabel } from '@/utils/format';
import {
  classifyDomain,
  countLaughExpressions,
  extractDomain,
  extractEmojis,
  extractUrls,
  isApologyMessage,
  isEmotionalSupportMessage,
  isInstigationMessage,
  isPlanningOrCancelMessage,
  isQuestionMessage,
} from '@/utils/text';

export function countWords(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

function median(values) {
  if (!values || values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function createEmptyMediaBreakdown() {
  return {
    image: 0,
    video: 0,
    audio: 0,
    voice_note: 0,
    document: 0,
    sticker: 0,
    gif: 0,
    contact: 0,
    location: 0,
    unknown_media: 0,
  };
}

export function computeConversationAnalytics(conversation, partialConfig = {}) {
  const config = { ...DEFAULT_ANALYTICS_CONFIG, ...partialConfig };
  const messages = conversation.messages || [];
  const participants = conversation.participants || [];

  let totalTextMessages = 0;
  let totalMediaMessages = 0;
  let totalDeletedMessages = 0;
  let totalSystemMessages = 0;
  let totalWords = 0;
  const days = new Set();

  let firstMsg = null;
  let lastMsg = null;

  const dailyMap = new Map();
  const monthlyMap = new Map();
  const hourlyActivity = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: formatHourLabel(hour),
    count: 0,
    bySender: {},
  }));

  const overallEmojiMap = new Map();
  const domainCategoryMap = new Map();

  // Aggregate communication theme recurrence (counts & active months only, zero message text)
  const themeBuckets = {
    'Playful Banter & Laughs': { count: 0, months: new Set() },
    'Questions & Curiosity': { count: 0, months: new Set() },
    'Support & Encouragement': { count: 0, months: new Set() },
    'Plans & Coordination': { count: 0, months: new Set() },
    'Late-Night Check-Ins': { count: 0, months: new Set() },
    'Media & Visual Drops': { count: 0, months: new Set() },
    'Debates & Hot Takes': { count: 0, months: new Set() },
  };

  const accMap = new Map();
  for (const p of participants) {
    accMap.set(p.displayName, {
      participantId: p.id,
      name: p.displayName,
      color: p.color,
      totalMessages: 0,
      textMessages: 0,
      mediaMessages: 0,
      deletedMessages: 0,
      totalWords: 0,
      wordCounts: [],
      shortResponseCount: 0,
      activeDays: new Set(),
      firstEpoch: Number.MAX_SAFE_INTEGER,
      lastEpoch: 0,
      nightOwlMessages: 0,
      earlyBirdMessages: 0,
      emojiTotal: 0,
      emojiMap: new Map(),
      laughExpressionCount: 0,
      mediaBreakdown: createEmptyMediaBreakdown(),
      linkCount: 0,
      questionCount: 0,
      apologyCount: 0,
      supportCount: 0,
      instigationCount: 0,
      planningCount: 0,
      longestMessageWordCount: 0,
      shortestMeaningfulWordCount: null,
      responseSamples: [],
      turnLengths: [],
      sessionsInitiated: 0,
    });
  }

  for (const msg of messages) {
    if (!firstMsg) firstMsg = msg;
    lastMsg = msg;

    if (msg.isSystem || !msg.sender) {
      totalSystemMessages++;
      continue;
    }

    const dateKey = msg.timestamp.slice(0, 10);
    const monthKey = msg.timestamp.slice(0, 7);
    const hour = Number(msg.timestamp.slice(11, 13));
    days.add(dateKey);

    let dayEntry = dailyMap.get(dateKey);
    if (!dayEntry) {
      dayEntry = { date: dateKey, count: 0, bySender: {} };
      dailyMap.set(dateKey, dayEntry);
    }
    dayEntry.count++;
    dayEntry.bySender[msg.sender] = (dayEntry.bySender[msg.sender] || 0) + 1;

    let moEntry = monthlyMap.get(monthKey);
    if (!moEntry) {
      moEntry = { count: 0, bySender: {}, words: 0, textCount: 0 };
      monthlyMap.set(monthKey, moEntry);
    }
    moEntry.count++;
    moEntry.bySender[msg.sender] = (moEntry.bySender[msg.sender] || 0) + 1;

    if (hour >= 0 && hour < 24) {
      hourlyActivity[hour].count++;
      hourlyActivity[hour].bySender[msg.sender] = (hourlyActivity[hour].bySender[msg.sender] || 0) + 1;
    }

    const acc = accMap.get(msg.sender);
    if (!acc) continue;

    acc.totalMessages++;
    acc.activeDays.add(dateKey);
    if (msg.epochMs < acc.firstEpoch) acc.firstEpoch = msg.epochMs;
    if (msg.epochMs > acc.lastEpoch) acc.lastEpoch = msg.epochMs;
    if (hour >= 0 && hour < 5) {
      acc.nightOwlMessages++;
      themeBuckets['Late-Night Check-Ins'].count++;
      themeBuckets['Late-Night Check-Ins'].months.add(monthKey);
    }
    if (hour >= 5 && hour < 9) acc.earlyBirdMessages++;

    if (msg.isDeleted) {
      totalDeletedMessages++;
      acc.deletedMessages++;
    } else if (msg.type === 'media') {
      totalMediaMessages++;
      acc.mediaMessages++;
      const cat = msg.mediaType || 'unknown_media';
      acc.mediaBreakdown[cat] = (acc.mediaBreakdown[cat] || 0) + 1;
      themeBuckets['Media & Visual Drops'].count++;
      themeBuckets['Media & Visual Drops'].months.add(monthKey);
    } else {
      totalTextMessages++;
      acc.textMessages++;
      const wc = countWords(msg.text);
      totalWords += wc;
      acc.totalWords += wc;
      acc.wordCounts.push(wc);
      moEntry.words += wc;
      moEntry.textCount++;

      if (wc <= 2) acc.shortResponseCount++;
      if (isQuestionMessage(msg.text)) {
        acc.questionCount++;
        themeBuckets['Questions & Curiosity'].count++;
        themeBuckets['Questions & Curiosity'].months.add(monthKey);
      }
      if (isApologyMessage(msg.text)) acc.apologyCount++;
      if (isEmotionalSupportMessage(msg.text)) {
        acc.supportCount++;
        themeBuckets['Support & Encouragement'].count++;
        themeBuckets['Support & Encouragement'].months.add(monthKey);
      }
      if (isInstigationMessage(msg.text)) {
        acc.instigationCount++;
        themeBuckets['Debates & Hot Takes'].count++;
        themeBuckets['Debates & Hot Takes'].months.add(monthKey);
      }
      if (isPlanningOrCancelMessage(msg.text)) {
        acc.planningCount++;
        themeBuckets['Plans & Coordination'].count++;
        themeBuckets['Plans & Coordination'].months.add(monthKey);
      }

      const laughs = countLaughExpressions(msg.text);
      if (laughs > 0) {
        acc.laughExpressionCount += laughs;
        themeBuckets['Playful Banter & Laughs'].count += laughs;
        themeBuckets['Playful Banter & Laughs'].months.add(monthKey);
      }

      const emojis = extractEmojis(msg.text);
      acc.emojiTotal += emojis.length;
      for (const e of emojis) {
        overallEmojiMap.set(e, (overallEmojiMap.get(e) || 0) + 1);
        acc.emojiMap.set(e, (acc.emojiMap.get(e) || 0) + 1);
      }

      const urls = extractUrls(msg.text);
      for (const url of urls) {
        acc.linkCount++;
        const domain = extractDomain(url);
        if (domain) {
          const cat = classifyDomain(domain);
          domainCategoryMap.set(cat, (domainCategoryMap.get(cat) || 0) + 1);
        }
      }

      if (wc > acc.longestMessageWordCount) {
        acc.longestMessageWordCount = wc;
      }
      if (wc >= 2 && (acc.shortestMeaningfulWordCount === null || wc < acc.shortestMeaningfulWordCount)) {
        acc.shortestMeaningfulWordCount = wc;
      }
    }
  }

  const userMsgs = messages.filter((m) => !m.isSystem && m.sender);
  const sessionGapMs = config.sessionGapHours * 60 * 60 * 1000;
  const respCapMs = config.responseTimeCapHours * 60 * 60 * 1000;
  const silenceMs = config.silenceObservationHours * 60 * 60 * 1000;
  const quickReplyMs = 15 * 60 * 1000;

  const sessions = [];
  const quietPeriods = [];
  const reviverCounts = {};
  const silenceStarterCounts = {};
  const edgeMap = new Map();
  let totalTransitions = 0;

  if (userMsgs.length > 0) {
    let currSessionMsgs = [userMsgs[0]];
    const firstAcc = accMap.get(userMsgs[0].sender);
    if (firstAcc) firstAcc.sessionsInitiated++;

    let runSender = userMsgs[0].sender;
    let runLen = 1;

    for (let i = 1; i < userMsgs.length; i++) {
      const prev = userMsgs[i - 1];
      const curr = userMsgs[i];
      const gap = curr.epochMs - prev.epochMs;

      if (curr.sender === runSender) {
        runLen++;
      } else {
        const prevAcc = accMap.get(runSender);
        if (prevAcc) prevAcc.turnLengths.push(runLen);
        runSender = curr.sender;
        runLen = 1;

        if (gap >= 0 && gap <= respCapMs) {
          const currAcc = accMap.get(curr.sender);
          if (currAcc) currAcc.responseSamples.push(gap);
        }

        if (gap <= sessionGapMs) {
          totalTransitions++;
          const edgeKey = `${curr.sender}→${prev.sender}`;
          let edge = edgeMap.get(edgeKey);
          if (!edge) {
            edge = { from: curr.sender, to: prev.sender, adjacencyCount: 0, quickReplyCount: 0 };
            edgeMap.set(edgeKey, edge);
          }
          edge.adjacencyCount++;
          if (gap <= quickReplyMs) edge.quickReplyCount++;
        }
      }

      if (gap >= silenceMs) {
        quietPeriods.push({
          startTimestamp: prev.timestamp,
          endTimestamp: curr.timestamp,
          durationHours: Number((gap / (1000 * 60 * 60)).toFixed(1)),
          precededBySender: prev.sender,
          revivedBySender: curr.sender,
        });
        silenceStarterCounts[prev.sender] = (silenceStarterCounts[prev.sender] || 0) + 1;
        reviverCounts[curr.sender] = (reviverCounts[curr.sender] || 0) + 1;
      }

      if (gap >= sessionGapMs) {
        sessions.push(buildSession(currSessionMsgs, sessions.length + 1));
        currSessionMsgs = [curr];
        const initAcc = accMap.get(curr.sender);
        if (initAcc) initAcc.sessionsInitiated++;
      } else {
        currSessionMsgs.push(curr);
      }
    }

    const lastRunAcc = accMap.get(runSender);
    if (lastRunAcc) lastRunAcc.turnLengths.push(runLen);
    sessions.push(buildSession(currSessionMsgs, sessions.length + 1));
  }

  let longestSession = null;
  for (const s of sessions) {
    if (
      !longestSession ||
      s.messageCount > longestSession.messageCount ||
      (s.messageCount === longestSession.messageCount && s.durationMinutes > longestSession.durationMinutes)
    ) {
      longestSession = s;
    }
  }

  let longestSilence = null;
  for (const q of quietPeriods) {
    if (!longestSilence || q.durationHours > longestSilence.durationHours) longestSilence = q;
  }

  const dailyActivity = [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date));
  let busiestDay = null;
  for (const d of dailyActivity) {
    if (!busiestDay || d.count > busiestDay.count) busiestDay = d;
  }

  let longestActiveStreakDays = 0;
  let currentStreak = 0;
  let prevDayEpoch = null;
  for (const d of dailyActivity) {
    const epoch = new Date(`${d.date}T00:00:00`).getTime();
    if (prevDayEpoch !== null && Math.round((epoch - prevDayEpoch) / (1000 * 60 * 60 * 24)) === 1) {
      currentStreak++;
    } else {
      currentStreak = 1;
    }
    if (currentStreak > longestActiveStreakDays) longestActiveStreakDays = currentStreak;
    prevDayEpoch = epoch;
  }

  const monthlyActivity = [...monthlyMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, m]) => {
      const [y, mo] = month.split('-');
      const d = new Date(Number(y), Number(mo) - 1, 1);
      const label = Number.isNaN(d.getTime())
        ? month
        : new Intl.DateTimeFormat('en-US', { month: 'short', year: '2-digit' }).format(d);
      return {
        month,
        label,
        count: m.count,
        bySender: m.bySender,
        avgWords: m.textCount > 0 ? Number((m.words / m.textCount).toFixed(1)) : 0,
      };
    });

  const peakMonth =
    monthlyActivity.length > 0
      ? [...monthlyActivity].sort((a, b) => b.count - a.count)[0]
      : null;

  const totalMessages = totalTextMessages + totalMediaMessages + totalDeletedMessages;

  const participantStats = [...accMap.values()]
    .map((acc) => {
      const observedSpanDays =
        acc.lastEpoch >= acc.firstEpoch
          ? Math.max(1, Math.round((acc.lastEpoch - acc.firstEpoch) / (1000 * 60 * 60 * 24)) + 1)
          : 1;
      const respSum = acc.responseSamples.reduce((a, b) => a + b, 0);
      const fastestResp =
        acc.responseSamples.length > 0
          ? acc.responseSamples.reduce((m, v) => (v < m ? v : m), acc.responseSamples[0])
          : null;
      const maxStreak =
        acc.turnLengths.length > 0
          ? acc.turnLengths.reduce((m, v) => (v > m ? v : m), 0)
          : 0;
      const turnSum = acc.turnLengths.reduce((a, b) => a + b, 0);

      const topEmojis = [...acc.emojiMap.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([emoji, count]) => ({ emoji, count }));

      return {
        participantId: acc.participantId,
        name: acc.name,
        color: acc.color,
        totalMessages: acc.totalMessages,
        textMessages: acc.textMessages,
        mediaMessages: acc.mediaMessages,
        deletedMessages: acc.deletedMessages,
        totalWords: acc.totalWords,
        avgWordsPerMessage:
          acc.textMessages > 0 ? Number((acc.totalWords / acc.textMessages).toFixed(1)) : 0,
        medianWordsPerMessage: Number((median(acc.wordCounts) || 0).toFixed(1)),
        shortResponseCount: acc.shortResponseCount,
        shortResponseRate:
          acc.textMessages > 0 ? Number((acc.shortResponseCount / acc.textMessages).toFixed(3)) : 0,
        percentageShare:
          totalMessages > 0 ? Number(((acc.totalMessages / totalMessages) * 100).toFixed(1)) : 0,
        activeDays: acc.activeDays.size,
        observedSpanDays,
        messagesPerActiveDay:
          acc.activeDays.size > 0
            ? Number((acc.totalMessages / acc.activeDays.size).toFixed(1))
            : 0,
        sessionsInitiated: acc.sessionsInitiated,
        initiationRate:
          sessions.length > 0 ? Number(((acc.sessionsInitiated / sessions.length) * 100).toFixed(1)) : 0,
        avgResponseTimeMs:
          acc.responseSamples.length > 0 ? Math.round(respSum / acc.responseSamples.length) : null,
        medianResponseTimeMs: median(acc.responseSamples),
        fastestResponseTimeMs: fastestResp,
        responseSampleCount: acc.responseSamples.length,
        longestDoubleTextStreak: maxStreak,
        avgMessagesPerTurn:
          acc.turnLengths.length > 0 ? Number((turnSum / acc.turnLengths.length).toFixed(2)) : 0,
        nightOwlMessages: acc.nightOwlMessages,
        earlyBirdMessages: acc.earlyBirdMessages,
        topEmojis,
        emojisPer100Messages:
          acc.textMessages > 0 ? Number(((acc.emojiTotal / acc.textMessages) * 100).toFixed(1)) : 0,
        laughExpressionCount: acc.laughExpressionCount,
        mediaBreakdown: acc.mediaBreakdown,
        linkCount: acc.linkCount,
        questionCount: acc.questionCount,
        apologyCount: acc.apologyCount,
        supportCount: acc.supportCount,
        instigationCount: acc.instigationCount,
        planningCount: acc.planningCount,
        longestMessageWordCount: acc.longestMessageWordCount,
        shortestMeaningfulWordCount: acc.shortestMeaningfulWordCount,
      };
    })
    .sort((a, b) => b.totalMessages - a.totalMessages);

  const interactionEdges = [...edgeMap.values()]
    .map((e) => ({ ...e, weight: e.adjacencyCount + e.quickReplyCount * 0.5, basis: 'adjacency-estimate' }))
    .sort((a, b) => b.weight - a.weight);

  const pairMap = new Map();
  for (const edge of interactionEdges) {
    const [a, b] = [edge.from, edge.to].sort();
    const key = `${a}:::${b}`;
    let pair = pairMap.get(key);
    if (!pair) {
      pair = { participantA: a, participantB: b, bidirectionalCount: 0, quickReplyCount: 0 };
      pairMap.set(key, pair);
    }
    pair.bidirectionalCount += edge.adjacencyCount;
    pair.quickReplyCount += edge.quickReplyCount;
  }
  const topPairRaw = [...pairMap.values()].sort((x, y) => y.bidirectionalCount - x.bidirectionalCount)[0] || null;
  const topInteractionPair = topPairRaw
    ? {
        ...topPairRaw,
        shareOfTransitions:
          totalTransitions > 0
            ? Number(((topPairRaw.bidirectionalCount / totalTransitions) * 100).toFixed(1))
            : 0,
        basis: 'adjacency-estimate',
      }
    : null;

  const eraComparison = computeEraComparison(userMsgs);

  const topEmojis = [...overallEmojiMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([emoji, count]) => ({ emoji, count }));

  const linkCategories = [...domainCategoryMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) => ({ category, count }));

  const recurringThemes = Object.entries(themeBuckets)
    .map(([theme, info]) => ({
      theme,
      count: info.count,
      monthsActive: info.months.size,
    }))
    .filter((t) => t.count > 0)
    .sort((a, b) => b.count - a.count);

  const totalSpanDays =
    firstMsg && lastMsg
      ? Math.max(1, Math.round((lastMsg.epochMs - firstMsg.epochMs) / (1000 * 60 * 60 * 24)) + 1)
      : 0;

  return {
    mode: conversation.mode,
    config,
    totalMessages,
    totalTextMessages,
    totalMediaMessages,
    totalDeletedMessages,
    totalSystemMessages,
    totalWords,
    activeDays: days.size,
    totalSpanDays,
    firstMessageAt: firstMsg?.timestamp || null,
    lastMessageAt: lastMsg?.timestamp || null,
    dateRangeLabel: firstMsg
      ? `${firstMsg.timestamp.slice(0, 10)} → ${lastMsg.timestamp.slice(0, 10)}`
      : 'No messages',
    participants: participantStats,
    sessions,
    totalSessions: sessions.length,
    longestSession,
    dailyActivity,
    monthlyActivity,
    peakMonth,
    hourlyActivity,
    busiestDay,
    quietPeriods,
    longestSilence,
    reviverCounts,
    silenceStarterCounts,
    topEmojis,
    linkCategories,
    recurringThemes,
    interactionEdges,
    topInteractionPair,
    eraComparison,
    longestActiveStreakDays,
  };
}

function buildSession(msgs, index) {
  const first = msgs[0];
  const last = msgs[msgs.length - 1];
  const participantCounts = {};
  for (const m of msgs) {
    if (m.sender) participantCounts[m.sender] = (participantCounts[m.sender] || 0) + 1;
  }
  return {
    id: `session_${index}`,
    startTimestamp: first.timestamp,
    endTimestamp: last.timestamp,
    durationMinutes: Math.max(1, Math.round((last.epochMs - first.epochMs) / (1000 * 60))),
    messageCount: msgs.length,
    initiator: first.sender || 'Unknown',
    participantCounts,
    dateKey: first.timestamp.slice(0, 10),
  };
}

function computeEraComparison(userMsgs) {
  if (userMsgs.length < 6) return [];
  const third = Math.floor(userMsgs.length / 3);
  const slices = [
    { era: 'early', label: 'Early Chapter', msgs: userMsgs.slice(0, third) },
    { era: 'middle', label: 'Middle Chapter', msgs: userMsgs.slice(third, third * 2) },
    { era: 'recent', label: 'Recent Chapter', msgs: userMsgs.slice(third * 2) },
  ];
  return slices.map((s) => {
    const counts = new Map();
    const hours = new Array(24).fill(0);
    const days = new Set();
    let words = 0;
    let textCount = 0;

    for (const m of s.msgs) {
      if (m.sender) counts.set(m.sender, (counts.get(m.sender) || 0) + 1);
      const hr = Number(m.timestamp.slice(11, 13));
      if (hr >= 0 && hr < 24) hours[hr]++;
      days.add(m.timestamp.slice(0, 10));
      if (m.type === 'text') {
        words += countWords(m.text);
        textCount++;
      }
    }

    let topSender = null;
    let maxC = -1;
    for (const [k, v] of counts.entries()) {
      if (v > maxC) {
        maxC = v;
        topSender = k;
      }
    }
    let peakHour = 0;
    for (let h = 1; h < 24; h++) {
      if (hours[h] > hours[peakHour]) peakHour = h;
    }

    return {
      era: s.era,
      label: s.label,
      dateRange: `${s.msgs[0]?.timestamp.slice(0, 10) || ''} → ${s.msgs[s.msgs.length - 1]?.timestamp.slice(0, 10) || ''}`,
      totalMessages: s.msgs.length,
      avgWordsPerMessage: textCount > 0 ? Number((words / textCount).toFixed(1)) : 0,
      topSender,
      peakHour,
      messagesPerDay: days.size > 0 ? Number((s.msgs.length / days.size).toFixed(1)) : 0,
    };
  });
}
