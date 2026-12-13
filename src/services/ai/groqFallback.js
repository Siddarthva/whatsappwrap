export const AI_UNAVAILABLE_NOTICE =
  'AI insights are temporarily unavailable. Your conversation statistics and Wrapped cards are still ready.';

export function buildGroqFallbackResult(reasonMessage) {
  return {
    enabled: false,
    usedFallback: true,
    insightsByCardId: {},
    warnings: [reasonMessage ? `${AI_UNAVAILABLE_NOTICE} (${reasonMessage})` : AI_UNAVAILABLE_NOTICE],
  };
}
