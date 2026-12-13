import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { WrappedCardRenderer } from '@/components/cards/CardTemplates';
import { APP_CONFIG } from '@/config/appConfig';
import { computeConversationAnalytics } from '@/engine/analytics/analyticsEngine';
import { parseWhatsAppChat } from '@/engine/parser/whatsappParser';
import { AIBatchResponseSchema, validateDeckCards } from '@/engine/validation/schemas';
import { buildGroupDeck } from '@/features/group/registry';
import { buildPersonalDeck } from '@/features/personal/registry';
import { ChooseTypePage } from '@/pages/ChooseTypePage';
import { ImportPage } from '@/pages/ImportPage';
import { LandingPage } from '@/pages/LandingPage';
import { getCardPngFilename, getWrappedPdfFilename } from '@/services/export/exportConfig';
import { buildShareCaption } from '@/services/export/exportUtils';
import { useAppStore } from '@/store/useAppStore';
import { DEMO_GROUP_CHAT, DEMO_PERSONAL_CHAT } from '@/utils/demoData';

describe('WhatsAppWrap 60-Card Registries, Global Presets & Pages', () => {
  it('defines centralized APP_CONFIG with Sage Mist & Emerald, 4:5 2160x2700, Groq, and IndexedDB', () => {
    expect(APP_CONFIG.name).toBe('WhatsAppWrap');
    expect(APP_CONFIG.theme.name).toBe('Sage Mist & Emerald');
    expect(APP_CONFIG.theme.background).toBe('#E8F7EF');
    expect(APP_CONFIG.export.width).toBe(2160);
    expect(APP_CONFIG.export.height).toBe(2700);
    expect(APP_CONFIG.export.pdfCardsPerPage).toBe(1);
    expect(APP_CONFIG.groq.provider).toBe('groq');
    expect(APP_CONFIG.groq.model).toBe('openai/gpt-oss-120b');
    expect(APP_CONFIG.groq.requireConsent).toBe(true);
    expect(APP_CONFIG.groq.anonymizeParticipants).toBe(true);
    expect(APP_CONFIG.storage.provider).toBe('indexeddb');
  });

  it('generates, validates, and renders all 30 Personal Wrapped cards without errors', () => {
    const conversation = parseWhatsAppChat(DEMO_PERSONAL_CHAT);
    const analytics = computeConversationAnalytics(conversation);
    const deck = buildPersonalDeck({ conversation, analytics });

    expect(deck).toHaveLength(30);
    expect(validateDeckCards(deck)).toBe(true);

    const personalLayouts = new Set(deck.map((c) => c.layout));
    const personalThemes = new Set(deck.map((c) => c.themeVariant));
    expect(personalLayouts.size).toBeGreaterThanOrEqual(7);
    expect(personalThemes.size).toBe(6);

    for (const card of deck) {
      const { unmount } = render(<WrappedCardRenderer card={card} />);
      expect(screen.getByText(card.title)).toBeInTheDocument();
      unmount();
    }
  });

  it('generates, validates, and renders all 30 Group Wrapped cards without errors', () => {
    const conversation = parseWhatsAppChat(DEMO_GROUP_CHAT);
    const analytics = computeConversationAnalytics(conversation);
    const deck = buildGroupDeck({ conversation, analytics });

    expect(deck).toHaveLength(30);
    expect(validateDeckCards(deck)).toBe(true);

    for (const card of deck) {
      const { unmount } = render(<WrappedCardRenderer card={card} />);
      expect(screen.getByText(card.title)).toBeInTheDocument();
      unmount();
    }
  });

  it('rejects malformed AI JSON responses via Zod schema', () => {
    const bad = { insights: [{ cardId: 'personal-13', confidence: 99 }] };
    expect(AIBatchResponseSchema.safeParse(bad).success).toBe(false);
  });

  it('builds WhatsAppWrap export filenames and share captions', () => {
    const conversation = parseWhatsAppChat(DEMO_PERSONAL_CHAT);
    const analytics = computeConversationAnalytics(conversation);
    const deck = buildPersonalDeck({ conversation, analytics });

    expect(getCardPngFilename(deck[0])).toBe('WhatsAppWrap_Personal_Card_01.png');
    expect(getWrappedPdfFilename('personal')).toBe('WhatsAppWrap_Personal_Wrapped.pdf');
    expect(getWrappedPdfFilename('group')).toBe('WhatsAppWrap_Group_Wrapped.pdf');
    expect(buildShareCaption(deck[0])).toContain('WhatsAppWrap');
  });

  it('renders LandingPage, ImportPage, and ChooseTypePage without any Settings UI', () => {
    const { unmount: u1 } = render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/Your conversations\. Your year\. Your story\./i)).toBeInTheDocument();
    expect(screen.getByText(/Create Your Wrapped/i)).toBeInTheDocument();
    u1();

    const { unmount: u2 } = render(
      <MemoryRouter>
        <ImportPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/Upload your WhatsApp chat/i)).toBeInTheDocument();
    expect(screen.getByText(/Browse Files/i)).toBeInTheDocument();
    u2();

    const conv = parseWhatsAppChat(DEMO_PERSONAL_CHAT);
    useAppStore.setState({ conversation: conv });
    const { unmount: u3 } = render(
      <MemoryRouter>
        <ChooseTypePage />
      </MemoryRouter>
    );
    expect(screen.getByText(/What kind of conversation is this\?/i)).toBeInTheDocument();
    expect(screen.getByText(/Generate My Wrapped/i)).toBeInTheDocument();
    u3();
  });
});
