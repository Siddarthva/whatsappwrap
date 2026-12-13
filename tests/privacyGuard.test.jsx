import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { WrappedCardRenderer } from '@/components/cards/CardTemplates';
import { computeConversationAnalytics } from '@/engine/analytics/analyticsEngine';
import { extractAIConversationContext } from '@/engine/insights/contextExtractor';
import { parseWhatsAppChat } from '@/engine/parser/whatsappParser';
import {
  SAFE_AGGREGATE_FALLBACK,
  sanitizeAIInsights,
  sanitizeCard,
  sanitizeDeck,
} from '@/engine/privacy/contentGuard';
import { CardSchema } from '@/engine/validation/schemas';
import { buildGroupDeck } from '@/features/group/registry';
import { buildPersonalDeck } from '@/features/personal/registry';
import { WrappedPage } from '@/pages/WrappedPage';
import { buildPersonalGroqPrompts } from '@/services/ai/groqPrompts';
import { exportIndividualCardPng } from '@/services/export/exportCard';
import { buildShareCaption } from '@/services/export/exportUtils';
import { exportWrappedPdf } from '@/services/export/exportWrappedPdf';
import { useAppStore } from '@/store/useAppStore';

const DISTINCTIVE_PERSONAL_FIXTURE = `10/03/2025, 09:15 - Jordan: SecretPineapplePizza42 is my midnight snack confession
10/03/2025, 09:17 - Taylor: Meet me near Elm Street Bakery at seven tonight 😂
10/03/2025, 09:19 - Jordan: Sorry my orange cat knocked over the espresso cup again!
10/03/2025, 23:55 - Taylor: Did you grab the neon green umbrella from the hallway?
11/03/2025, 01:12 - Jordan: Never tell anyone about the rooftop brass key haha`;

const DISTINCTIVE_GROUP_FIXTURE = `10/03/2025, 09:15 - Jordan: SecretPineapplePizza42 is the secret password
10/03/2025, 09:17 - Taylor: Meet me near Elm Street Bakery at seven tonight 😂
10/03/2025, 09:19 - Casey: Sorry my orange cat knocked over the espresso cup again!
10/03/2025, 23:55 - Morgan: Did you grab the neon green umbrella from the hallway?
11/03/2025, 01:12 - Jordan: Never tell anyone about the rooftop brass key haha`;

const FORBIDDEN_STRINGS = [
  'SecretPineapplePizza42',
  'Elm Street Bakery',
  'orange cat knocked over',
  'espresso cup',
  'neon green umbrella',
  'rooftop brass key',
  'midnight snack confession',
];

describe('Strict No-Chat-Text / Message Display Privacy Policy', () => {
  it('never leaks actual messages or fragments in any of the 30 Personal or 30 Group cards', () => {
    const pConv = parseWhatsAppChat(DISTINCTIVE_PERSONAL_FIXTURE);
    const pStats = computeConversationAnalytics(pConv);
    const pDeck = sanitizeDeck(
      buildPersonalDeck({ conversation: pConv, analytics: pStats }),
      pConv.messages
    ).cards;

    const gConv = parseWhatsAppChat(DISTINCTIVE_GROUP_FIXTURE);
    const gStats = computeConversationAnalytics(gConv);
    const gDeck = sanitizeDeck(
      buildGroupDeck({ conversation: gConv, analytics: gStats }),
      gConv.messages
    ).cards;

    const combinedSerialized = JSON.stringify([...pDeck, ...gDeck]);
    for (const forbidden of FORBIDDEN_STRINGS) {
      expect(combinedSerialized).not.toContain(forbidden);
    }

    for (const card of [...pDeck, ...gDeck]) {
      expect(CardSchema.safeParse(card).success).toBe(true);
      expect(card.evidence).toBeUndefined();
      expect(buildShareCaption(card)).not.toMatch(/SecretPineapple|Elm Street|espresso/i);
    }
  });

  it('never leaks message text in Story, List, Grid, or Export DOM outputs', () => {
    const pConv = parseWhatsAppChat(DISTINCTIVE_PERSONAL_FIXTURE);
    const pStats = computeConversationAnalytics(pConv);
    const pDeck = sanitizeDeck(
      buildPersonalDeck({ conversation: pConv, analytics: pStats }),
      pConv.messages
    ).cards;

    for (const mode of ['story', 'list', 'grid']) {
      useAppStore.setState({
        conversation: pConv,
        analytics: pStats,
        cards: pDeck,
        currentCardIndex: 0,
        viewMode: mode,
      });

      const { container, unmount } = render(
        <MemoryRouter>
          <WrappedPage />
        </MemoryRouter>
      );

      const htmlAndText = `${container.innerHTML} ${container.textContent}`;
      for (const forbidden of FORBIDDEN_STRINGS) {
        expect(htmlAndText).not.toContain(forbidden);
      }
      unmount();
    }

    // Export mode render check across cards
    for (const card of pDeck) {
      const { container, unmount } = render(<WrappedCardRenderer card={card} exportMode />);
      for (const forbidden of FORBIDDEN_STRINGS) {
        expect(container.innerHTML).not.toContain(forbidden);
      }
      unmount();
    }
  });

  it('never leaks raw messages into Groq AI prompts and blocks leaked quotes returned by AI', () => {
    const pConv = parseWhatsAppChat(DISTINCTIVE_PERSONAL_FIXTURE);
    const pStats = computeConversationAnalytics(pConv);
    const ctx = extractAIConversationContext(pConv, pStats, { anonymize: true });
    const prompts = buildPersonalGroqPrompts(ctx, pStats, 'medium');

    const promptBlob = `${prompts.systemPrompt} ${prompts.batch1UserPrompt} ${prompts.batch2UserPrompt}`;
    for (const forbidden of FORBIDDEN_STRINGS) {
      expect(promptBlob).not.toContain(forbidden);
    }

    // Simulate hostile/buggy AI output attempting to inject quotes or message fragments
    const { insights, violations } = sanitizeAIInsights(
      {
        'personal-20': {
          cardId: 'personal-20',
          headline: 'Highlight',
          interpretation: 'Someone literally said "SecretPineapplePizza42 is my midnight snack confession"!',
          evidence: [{ quote: 'Elm Street Bakery' }],
        },
        'personal-22': {
          cardId: 'personal-22',
          headline: 'Theme',
          interpretation: 'Recurring discussion about the neon green umbrella in the hallway.',
        },
      },
      pConv.messages
    );

    expect(violations.length).toBeGreaterThan(0);
    expect(insights['personal-20'].evidence).toBeUndefined();
    expect(insights['personal-20'].interpretation).toBe(SAFE_AGGREGATE_FALLBACK);
    expect(insights['personal-22'].interpretation).toBe(SAFE_AGGREGATE_FALLBACK);
  });

  it('strips prohibited fields and blocks PNG/PDF export if un-sanitized quote content is passed', async () => {
    const pConv = parseWhatsAppChat(DISTINCTIVE_PERSONAL_FIXTURE);
    const pStats = computeConversationAnalytics(pConv);
    const deck = buildPersonalDeck({ conversation: pConv, analytics: pStats });

    const poisonedCard = {
      ...deck[0],
      evidence: [{ quote: 'SecretPineapplePizza42' }],
      interpretation: 'Person said "SecretPineapplePizza42 is my midnight snack confession"',
    };

    const { card: cleaned, violations } = sanitizeCard(poisonedCard, pConv.messages);
    expect(violations.length).toBeGreaterThan(0);
    expect(cleaned.evidence).toBeUndefined();
    expect(cleaned.interpretation).toBe(SAFE_AGGREGATE_FALLBACK);

    const dummyEl = document.createElement('div');
    await expect(exportIndividualCardPng(dummyEl, poisonedCard)).rejects.toThrow(
      /privacy content validation/i
    );
    await expect(
      exportWrappedPdf({
        cards: [poisonedCard],
        mode: 'personal',
        renderCardElement: vi.fn(async () => dummyEl),
      })
    ).rejects.toThrow(/failed privacy validation/i);
  });
});
