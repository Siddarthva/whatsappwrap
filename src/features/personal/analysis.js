import { formatNumber } from '@/utils/format';

export function pickByMetric(participants, getter) {
  if (!participants || participants.length === 0) return null;
  const sorted = [...participants].sort((a, b) => getter(b) - getter(a));
  if (getter(sorted[0]) === 0) return null;
  return sorted[0];
}

export function buildPersonalRoast(participant, intensity) {
  const name = participant.name;
  const shortPct = Math.round(participant.shortResponseRate * 100);
  if (intensity === 'mild') {
    return `${name} sent ${formatNumber(participant.totalMessages)} messages with an average of ${participant.avgWordsPerMessage} words each — consistently keeping the thread alive.`;
  }
  if (intensity === 'spicy') {
    return participant.longestDoubleTextStreak >= 4
      ? `${name} once sent ${participant.longestDoubleTextStreak} messages in a row without waiting for a reply. Patience is apparently optional.`
      : `${name} turned ${shortPct}% of replies into 1–2 word minimalism while expecting full emotional bandwidth in return.`;
  }
  return `${name} averaged ${participant.avgWordsPerMessage} words/message and racked up a ${participant.longestDoubleTextStreak}-message burst streak.`;
}
