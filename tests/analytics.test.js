import { describe, expect, it } from 'vitest';
import { computeConversationAnalytics } from '@/engine/analytics/analyticsEngine';
import { parseWhatsAppChat } from '@/engine/parser/whatsappParser';
import { DEMO_GROUP_CHAT, DEMO_PERSONAL_CHAT } from '@/utils/demoData';

describe('Deterministic Analytics Engine', () => {
  it('computes personal metrics, response times (excluding long gaps), link categories, and emojis without exposing message text', () => {
    const conv = parseWhatsAppChat(DEMO_PERSONAL_CHAT);
    const stats = computeConversationAnalytics(conv);

    expect(stats.mode).toBe('personal');
    expect(stats.totalMessages).toBeGreaterThan(20);
    expect(stats.totalWords).toBeGreaterThan(100);
    expect(stats.participants).toHaveLength(2);
    expect(stats.linkCategories.length).toBeGreaterThan(0);
    expect(stats.topEmojis.length).toBeGreaterThan(0);
    expect(stats.recurringThemes.length).toBeGreaterThan(0);
    expect(stats.totalSessions).toBeGreaterThanOrEqual(3);
    expect(stats.participants[0].medianResponseTimeMs).toBeLessThan(30 * 60 * 1000);
    expect(stats.notableQuotes).toBeUndefined();
    expect(stats.participants[0].longestMessage).toBeUndefined();
    expect(stats.participants[0].longestMessageWordCount).toBeGreaterThan(0);
  });

  it('computes group metrics, interaction adjacency pair, and streaks', () => {
    const conv = parseWhatsAppChat(DEMO_GROUP_CHAT);
    const stats = computeConversationAnalytics(conv);

    expect(stats.mode).toBe('group');
    expect(stats.participants.length).toBe(5);
    expect(stats.topInteractionPair).not.toBeNull();
    expect(stats.topInteractionPair.basis).toBe('adjacency-estimate');
    expect(stats.eraComparison.length).toBe(3);
  });

  it('handles single-message and empty edge cases safely', () => {
    const emptyConv = parseWhatsAppChat('');
    const emptyStats = computeConversationAnalytics(emptyConv);
    expect(emptyStats.totalMessages).toBe(0);
    expect(emptyStats.participants).toHaveLength(0);

    const oneConv = parseWhatsAppChat('12/05/2025, 10:00 - Solo: Only one message');
    const oneStats = computeConversationAnalytics(oneConv);
    expect(oneStats.totalMessages).toBe(1);
    expect(oneStats.participants[0].medianResponseTimeMs).toBeNull();
  });
});
