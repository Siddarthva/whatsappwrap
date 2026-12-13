export function extractAIConversationContext(conversation, analytics, options = {}) {
  const anonymize = options.anonymize !== false;

  const nameMap = {};
  const reverseNameMap = {};

  (conversation.participants || []).forEach((p, idx) => {
    const alias = anonymize
      ? `Person ${String.fromCharCode(65 + (idx % 26))}${idx >= 26 ? idx : ''}`
      : p.displayName;
    nameMap[alias] = p.displayName;
    reverseNameMap[p.displayName] = alias;
  });

  // Strictly aggregate numerical summaries & precomputed category frequencies — ZERO message text or snippets
  const participantSummaries = (analytics.participants || []).map((p) => ({
    participantLabel: reverseNameMap[p.name] || p.name,
    totalMessages: p.totalMessages,
    percentageShare: p.percentageShare,
    avgWordsPerMessage: p.avgWordsPerMessage,
    medianWordsPerMessage: p.medianWordsPerMessage,
    shortResponseRate: p.shortResponseRate,
    sessionsInitiated: p.sessionsInitiated,
    nightOwlMessages: p.nightOwlMessages,
    earlyBirdMessages: p.earlyBirdMessages,
    longestDoubleTextStreak: p.longestDoubleTextStreak,
    emojisPer100Messages: p.emojisPer100Messages,
    laughExpressionCount: p.laughExpressionCount,
    questionCount: p.questionCount,
    apologyCount: p.apologyCount,
    supportCount: p.supportCount,
    instigationCount: p.instigationCount,
    planningCount: p.planningCount,
    mediaMessages: p.mediaMessages,
    linkCount: p.linkCount,
  }));

  return {
    mode: conversation.mode,
    anonymized: anonymize,
    nameMap,
    reverseNameMap,
    aggregateSummary: {
      totalMessages: analytics.totalMessages,
      totalWords: analytics.totalWords,
      activeDays: analytics.activeDays,
      totalSessions: analytics.totalSessions,
      dateRange: analytics.dateRangeLabel,
      peakMonth: analytics.peakMonth
        ? { label: analytics.peakMonth.label, count: analytics.peakMonth.count }
        : null,
      busiestDay: analytics.busiestDay
        ? { date: analytics.busiestDay.date, count: analytics.busiestDay.count }
        : null,
      longestActiveStreakDays: analytics.longestActiveStreakDays,
      topAdjacencyPair: analytics.topInteractionPair
        ? {
            participantA:
              reverseNameMap[analytics.topInteractionPair.participantA] ||
              analytics.topInteractionPair.participantA,
            participantB:
              reverseNameMap[analytics.topInteractionPair.participantB] ||
              analytics.topInteractionPair.participantB,
            shareOfTransitions: analytics.topInteractionPair.shareOfTransitions,
          }
        : null,
      participants: participantSummaries,
      monthlyActivity: (analytics.monthlyActivity || []).map((m) => ({
        month: m.label,
        count: m.count,
        avgWords: m.avgWords,
      })),
      recurringThemes: analytics.recurringThemes || [],
      linkCategories: analytics.linkCategories || [],
      topEmojis: (analytics.topEmojis || []).slice(0, 6),
    },
  };
}
