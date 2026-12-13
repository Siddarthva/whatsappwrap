const PRIVACY_RULE =
  'PRIVACY RULE: You are strictly prohibited from reproducing, quoting, paraphrasing, reconstructing, or revealing any actual WhatsApp message or identifiable fragment of conversation text. You may only generate generalized interpretations based on supplied aggregate statistics and approved analytical categories. Never output a message attributed to a participant. Never create fictional messages that appear to have been written by a real participant. If asked to provide an example from the conversation, refuse and provide an aggregate description instead.';

export function buildPersonalGroqPrompts(context, _analytics, roastIntensity) {
  const systemPrompt = `You are WhatsAppWrap analyzing aggregate statistics from a 2-person WhatsApp conversation.
${PRIVACY_RULE}
STRICT RULES:
1. Return ONLY valid JSON matching the requested schema.
2. NEVER calculate, alter, or invent numerical statistics — use only the verified aggregate metrics supplied.
3. NEVER output quotation marks containing speech, message snippets, or participant dialogue.
4. Distinguish playful interpretation and fictional predictions from factual statistics.
5. NEVER make psychological or medical diagnoses.`;

  const batch1UserPrompt = JSON.stringify({
    mode: 'personal',
    batch: 1,
    roastIntensity,
    aggregateAnalytics: context.aggregateSummary,
    cardsRequested: {
      'personal-13': 'The Unofficial Therapist — generalized interpretation of supportCount & listening metrics',
      'personal-14': 'The Main Character — generalized narrative ownership from turn & share metrics',
      'personal-15': 'The Professional Teaser — aggregate laugh/banter frequency patterns (zero message examples)',
      'personal-16': 'The Human Search Engine — aggregate questionCount & curiosity dynamics',
      'personal-17': 'The Walking Red Flag — playful non-diagnostic observations from streaks/hours/deletions',
      'personal-18': 'The Apology & Forgiveness Department — aggregate apology frequency & repair style (zero quotes)',
      'personal-19': 'The Unspoken Understanding — recurring theme categories & emoji shorthand',
      'personal-20': 'The Unfiltered Hall of Fame — peak activity periods & dominant communication categories',
    },
    outputSchema: {
      insights: [
        {
          cardId: 'personal-13',
          headline: 'string',
          interpretation: 'string (2-3 generalized sentences, zero quotes)',
          highlightedParticipant: 'participant alias or null',
          confidence: 0.75,
          extra: {},
        },
      ],
    },
  });

  const batch2UserPrompt = JSON.stringify({
    mode: 'personal',
    batch: 2,
    roastIntensity,
    aggregateAnalytics: context.aggregateSummary,
    cardsRequested: {
      'personal-21': 'The Conversation Eras — extra.eras: [{title, period, summary, vibe}]',
      'personal-22': 'The Top 5 Inside Jokes — extra.themes: [{themeLabel, categorySummary}] (5 anonymous theme labels, zero quotes)',
      'personal-23': 'The Emotional Weather Report — broad tone shifts over monthly activity',
      'personal-24': 'If Your Chat Were a Movie — extra.movie: {title, genre, tagline, plot}',
      'personal-25': 'The Glow-Up Timeline — communication evolution early vs recent',
      'personal-26': 'Your Shared Personality — duo conversational archetype',
      'personal-27': `The Ultimate Roast Battle (intensity: ${roastIntensity}) — extra.roasts: [{target, roast}]`,
      'personal-28': 'The Most Iconic Moment — generalized description of peak month/day statistics (zero quotes)',
      'personal-29': "Next Year's Predictions — clearly fictional extra.predictions: [string, string, string]",
      'personal-30': 'The Ultimate Two-Person Wrapped — short 1-sentence headline tagline',
    },
    outputSchema: {
      insights: [
        {
          cardId: 'personal-21',
          headline: 'string',
          interpretation: 'string',
          highlightedParticipant: 'participant alias or null',
          confidence: 0.8,
          extra: {},
        },
      ],
    },
  });

  return { systemPrompt, batch1UserPrompt, batch2UserPrompt };
}

export function buildGroupGroqPrompts(context, _analytics, roastIntensity) {
  const systemPrompt = `You are WhatsAppWrap analyzing aggregate statistics from a multi-person WhatsApp group conversation.
${PRIVACY_RULE}
STRICT RULES:
1. Return ONLY valid JSON matching the requested schema.
2. NEVER calculate, alter, or invent numerical statistics — use only the verified aggregate metrics supplied.
3. NEVER output quotation marks containing speech, message snippets, or participant dialogue.
4. Distinguish playful interpretation, fictional TV-show concepts, and predictions from factual statistics.
5. NEVER make psychological or medical diagnoses.`;

  const batch1UserPrompt = JSON.stringify({
    mode: 'group',
    batch: 1,
    roastIntensity,
    aggregateAnalytics: context.aggregateSummary,
    cardsRequested: {
      'group-13': 'The Group Therapist — generalized support-cue dynamics',
      'group-14': 'The Main Character Syndrome — burst-streak & volume dominance commentary',
      'group-15': 'The Professional Instigator — aggregate debate & question initiation commentary',
      'group-16': "The Group's Human Google — aggregate question-frequency commentary",
      'group-17': 'The Walking Red Flag — playful, non-diagnostic habit commentary',
      'group-18': 'The Apology Department — aggregate apology-cue frequency commentary',
      'group-19': 'The Silent Observers — normalized low-volume activity & adjacency duo dynamics',
      'group-20': 'The Unfiltered Hall of Fame — peak activity periods & dominant group communication categories',
    },
    outputSchema: {
      insights: [
        {
          cardId: 'group-13',
          headline: 'string',
          interpretation: 'string (2-3 generalized sentences, zero quotes)',
          highlightedParticipant: 'member alias or null',
          confidence: 0.75,
          extra: {},
        },
      ],
    },
  });

  const batch2UserPrompt = JSON.stringify({
    mode: 'group',
    batch: 2,
    roastIntensity,
    aggregateAnalytics: context.aggregateSummary,
    cardsRequested: {
      'group-21': "The Group's Monthly Eras — extra.eras: [{title, period, summary, vibe}]",
      'group-22': 'Top 5 Recurring Lore — extra.themes: [{themeLabel, categorySummary}] (5 anonymous theme labels, zero quotes)',
      'group-23': 'The Collective Toxic Trait — shared playful group quirk from aggregate metrics',
      'group-24': 'If This Group Were a TV Show — extra.movie: {title, genre, tagline, plot}',
      'group-25': 'Villain Arc vs. Glow-Up — how group metrics evolved across eras',
      'group-26': 'The Group Chaos Scorecard — narrative commentary on chaos score',
      'group-27': `Roast Roulette (intensity: ${roastIntensity}) — extra.roasts: [{target, roast}]`,
      'group-28': 'The Silent MVP — high-value contributor without #1 volume',
      'group-29': "Next Year's Group Prophecies — clearly fictional extra.predictions: [string, string, string]",
      'group-30': 'The Master Wrapped Receipt — crisp 1-sentence group headline tagline',
    },
    outputSchema: {
      insights: [
        {
          cardId: 'group-21',
          headline: 'string',
          interpretation: 'string',
          highlightedParticipant: 'member alias or null',
          confidence: 0.8,
          extra: {},
        },
      ],
    },
  });

  return { systemPrompt, batch1UserPrompt, batch2UserPrompt };
}
