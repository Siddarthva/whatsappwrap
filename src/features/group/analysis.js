import { formatNumber } from '@/utils/format';

export function buildGroupRoast(member, intensity) {
  if (intensity === 'mild') {
    return `${member.name} dropped ${formatNumber(member.totalMessages)} messages (${member.percentageShare}% of the group) and stayed active across ${member.activeDays} days.`;
  }
  if (intensity === 'spicy') {
    if (member.shortResponseRate > 0.4) {
      return `${member.name} treats the group like a drive-thru: ${Math.round(member.shortResponseRate * 100)}% of their messages are 2 words or fewer.`;
    }
    return `${member.name} once fired ${member.longestDoubleTextStreak} consecutive messages into the group before anyone could even type a comma.`;
  }
  return `${member.name}: ${member.avgWordsPerMessage} words/msg, ${member.longestDoubleTextStreak}-msg burst streak, ${member.nightOwlMessages} late-night texts.`;
}
