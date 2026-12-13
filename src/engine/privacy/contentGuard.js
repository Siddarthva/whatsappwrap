export const PERMITTED_CARD_FIELDS = [
  'id',
  'number',
  'act',
  'actTitle',
  'mode',
  'template',
  'layout',
  'themeVariant',
  'title',
  'subtitle',
  'engine',
  'availability',
  'confidence',
  'mainStat',
  'highlightedParticipant',
  'supportingMetrics',
  'chartType',
  'chartData',
  'interpretation',
  'calculationBasis',
  'isSpeculative',
  'extra',
];

const FORBIDDEN_FIELD_NAMES = new Set([
  'evidence',
  'quote',
  'quotes',
  'excerpt',
  'excerpts',
  'snippet',
  'snippets',
  'messageText',
  'rawText',
  'transcript',
  'messages',
  'sampledSnippets',
  'notableQuotes',
  'longestMessage',
  'shortestMeaningfulMessage',
]);

export const SAFE_AGGREGATE_FALLBACK =
  'Generated from aggregate conversation statistics and activity patterns. Individual message text is never displayed.';

function normalizeForMatch(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildMessageFingerprints(rawMessages = []) {
  const exactSentences = new Set();
  const fourWordGrams = new Set();

  for (const msg of rawMessages) {
    if (!msg || msg.isSystem || msg.type !== 'text') continue;
    const normalized = normalizeForMatch(msg.text);
    if (normalized.length >= 16) {
      exactSentences.add(normalized);
    }

    const words = normalized
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter(Boolean);

    for (let i = 0; i <= words.length - 4; i++) {
      const gram = `${words[i]} ${words[i + 1]} ${words[i + 2]} ${words[i + 3]}`;
      if (gram.length >= 16) {
        fourWordGrams.add(gram);
      }
    }
  }

  return { exactSentences, fourWordGrams };
}

export function containsProhibitedQuoteOrFragment(value, fingerprints) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;

  // Block quoted speech fragments ("..." or “...”) of 10+ characters
  if (/[“"][^”"]{10,}[”"]/.test(trimmed)) {
    return true;
  }

  // Block transcript-like timestamp or sender prefixes
  if (/\[\d{1,2}\/\d{1,2}\/\d{2,4}|\d{1,2}:\d{2}\s*-\s*[^:]+:/i.test(trimmed)) {
    return true;
  }

  if (!fingerprints) return false;
  const norm = normalizeForMatch(trimmed);

  for (const exact of fingerprints.exactSentences) {
    if (norm.includes(exact)) return true;
  }

  const normWords = norm
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .join(' ');

  for (const gram of fingerprints.fourWordGrams) {
    if (normWords.includes(gram)) return true;
  }

  return false;
}

function stripForbiddenKeys(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map((item) => stripForbiddenKeys(item));

  const clean = {};
  for (const [k, v] of Object.entries(obj)) {
    if (FORBIDDEN_FIELD_NAMES.has(k)) continue;
    clean[k] = stripForbiddenKeys(v);
  }
  return clean;
}

function sanitizeValueStrings(value, fingerprints, violations, contextPath) {
  if (typeof value === 'string') {
    if (containsProhibitedQuoteOrFragment(value, fingerprints)) {
      violations.push(`Blocked potential message content in ${contextPath}`);
      return SAFE_AGGREGATE_FALLBACK;
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item, idx) =>
      sanitizeValueStrings(item, fingerprints, violations, `${contextPath}[${idx}]`)
    );
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (FORBIDDEN_FIELD_NAMES.has(k)) {
        violations.push(`Removed forbidden field "${k}"`);
        continue;
      }
      out[k] = sanitizeValueStrings(v, fingerprints, violations, `${contextPath}.${k}`);
    }
    return out;
  }
  return value;
}

export function sanitizeCard(card, rawMessages = []) {
  const fingerprints = buildMessageFingerprints(rawMessages);
  const violations = [];

  const allowlisted = {};
  for (const field of PERMITTED_CARD_FIELDS) {
    if (field in card && !FORBIDDEN_FIELD_NAMES.has(field)) {
      allowlisted[field] = stripForbiddenKeys(card[field]);
    }
  }

  const sanitized = sanitizeValueStrings(allowlisted, fingerprints, violations, card.id || 'card');
  return {
    card: sanitized,
    violations,
  };
}

export function sanitizeDeck(cards = [], rawMessages = []) {
  const fingerprints = buildMessageFingerprints(rawMessages);
  const allViolations = [];

  const sanitizedCards = cards.map((card) => {
    const allowlisted = {};
    for (const field of PERMITTED_CARD_FIELDS) {
      if (field in card && !FORBIDDEN_FIELD_NAMES.has(field)) {
        allowlisted[field] = stripForbiddenKeys(card[field]);
      }
    }
    const violations = [];
    const cleanCard = sanitizeValueStrings(allowlisted, fingerprints, violations, card.id || 'card');
    if (violations.length > 0) {
      allViolations.push(...violations);
    }
    return cleanCard;
  });

  return {
    cards: sanitizedCards,
    violations: allViolations,
  };
}

export function sanitizeAIInsights(insightsByCardId = {}, rawMessages = []) {
  const fingerprints = buildMessageFingerprints(rawMessages);
  const sanitized = {};
  const violations = [];

  for (const [cardId, insight] of Object.entries(insightsByCardId)) {
    const stripped = stripForbiddenKeys(insight);
    const cardViolations = [];
    const clean = sanitizeValueStrings(stripped, fingerprints, cardViolations, `ai.${cardId}`);
    if (cardViolations.length > 0) {
      violations.push(...cardViolations);
      clean.headline = clean.headline === SAFE_AGGREGATE_FALLBACK ? 'Aggregate Insight' : clean.headline;
      clean.interpretation = SAFE_AGGREGATE_FALLBACK;
    }
    sanitized[cardId] = clean;
  }

  return { insights: sanitized, violations };
}
