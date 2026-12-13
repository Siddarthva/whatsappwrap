import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { WrappedCardRenderer } from '@/components/cards/CardTemplates';
import { PdfExportModal } from '@/components/export/PdfExportModal';
import { computeConversationAnalytics } from '@/engine/analytics/analyticsEngine';
import { parseWhatsAppChat } from '@/engine/parser/whatsappParser';
import { buildGroupDeck } from '@/features/group/registry';
import { buildPersonalDeck } from '@/features/personal/registry';
import { WrappedPage } from '@/pages/WrappedPage';
import { exportIndividualCardPng } from '@/services/export/exportCard';
import { EXPORT_CONFIG, getCardPngFilename, getWrappedPdfFilename } from '@/services/export/exportConfig';
import { exportWrappedPdf } from '@/services/export/exportWrappedPdf';
import { useAppStore } from '@/store/useAppStore';
import { DEMO_GROUP_CHAT, DEMO_PERSONAL_CHAT } from '@/utils/demoData';

const mockAddPage = vi.fn();
const mockAddImage = vi.fn();
const mockOutput = vi.fn(() => new Blob(['%PDF-1.4 mock'], { type: 'application/pdf' }));

vi.mock('jspdf', () => ({
  jsPDF: class MockJsPDF {
    addPage(...args) {
      return mockAddPage(...args);
    }
    addImage(...args) {
      return mockAddImage(...args);
    }
    output(...args) {
      return mockOutput(...args);
    }
  },
}));

const mockToPng = vi.fn(
  async () => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
);

vi.mock('html-to-image', () => ({
  toPng: (...args) => mockToPng(...args),
}));

describe('High-Quality Card Download, 3 Viewing Modes & 30-Page PDF Export', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAppStore.setState({
      viewMode: 'story',
      currentCardIndex: 0,
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    globalThis.fetch = vi.fn(async () => ({
      blob: async () => new Blob(['png-bytes'], { type: 'image/png' }),
    }));
    URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    URL.revokeObjectURL = vi.fn();
  });

  it('targets 2160 x 2700 (4:5 portrait) resolution and WhatsAppWrap filenames', () => {
    expect(EXPORT_CONFIG.baseWidth * EXPORT_CONFIG.pngPixelRatio).toBe(2160);
    expect(EXPORT_CONFIG.baseHeight * EXPORT_CONFIG.pngPixelRatio).toBe(2700);
    expect(EXPORT_CONFIG.pdfCardsPerPage).toBe(1);
    expect(EXPORT_CONFIG.pdfPageWidthMm / EXPORT_CONFIG.pdfPageHeightMm).toBeCloseTo(4 / 5, 4);

    expect(getCardPngFilename({ mode: 'personal', number: 1 })).toBe('WhatsAppWrap_Personal_Card_01.png');
    expect(getCardPngFilename({ mode: 'group', number: 30 })).toBe('WhatsAppWrap_Group_Card_30.png');
    expect(getWrappedPdfFilename('personal')).toBe('WhatsAppWrap_Personal_Wrapped.pdf');
    expect(getWrappedPdfFilename('group')).toBe('WhatsAppWrap_Group_Wrapped.pdf');
  });

  it('exports an individual card at 2160 x 2700 with zero navigation UI inside export container', async () => {
    const conv = parseWhatsAppChat(DEMO_PERSONAL_CHAT);
    const stats = computeConversationAnalytics(conv);
    const deck = buildPersonalDeck({ conversation: conv, analytics: stats });

    const { container } = render(<WrappedCardRenderer card={deck[0]} exportMode />);
    const exportNode = container.firstChild;

    expect(container.querySelector('button')).toBeNull();
    expect(exportNode).toHaveClass('whatsappwrap-poster-canvas');
    expect(exportNode.getAttribute('data-layout')).toBe('editorial-poster');
    expect(exportNode.getAttribute('data-theme-variant')).toBe('gradient-cinematic');

    const result = await exportIndividualCardPng(exportNode, deck[0]);
    expect(result.filename).toBe('WhatsAppWrap_Personal_Card_01.png');
    expect(result.width).toBe(2160);
    expect(result.height).toBe(2700);
  });

  it('exports all 30 Personal Wrapped cards into a 30-page PDF in exact story order', async () => {
    const conv = parseWhatsAppChat(DEMO_PERSONAL_CHAT);
    const stats = computeConversationAnalytics(conv);
    const deck = buildPersonalDeck({ conversation: conv, analytics: stats });
    const shuffled = [...deck].reverse();

    const capturedOrder = [];
    const dummyEl = document.createElement('div');
    const progressCalls = [];

    const result = await exportWrappedPdf({
      cards: shuffled,
      mode: 'personal',
      renderCardElement: async (card) => {
        capturedOrder.push(card.number);
        return dummyEl;
      },
      onProgress: (p) => progressCalls.push(p.current),
    });

    expect(result.filename).toBe('WhatsAppWrap_Personal_Wrapped.pdf');
    expect(result.pageCount).toBe(30);
    expect(capturedOrder).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    expect(mockAddPage).toHaveBeenCalledTimes(29);
    expect(mockAddImage).toHaveBeenCalledTimes(30);
    expect(progressCalls).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
  });

  it('exports all 30 Group Wrapped cards into a separate 30-page PDF', async () => {
    const conv = parseWhatsAppChat(DEMO_GROUP_CHAT);
    const stats = computeConversationAnalytics(conv);
    const deck = buildGroupDeck({ conversation: conv, analytics: stats });

    const dummyEl = document.createElement('div');
    const result = await exportWrappedPdf({
      cards: deck,
      mode: 'group',
      renderCardElement: async () => dummyEl,
    });

    expect(result.filename).toBe('WhatsAppWrap_Group_Wrapped.pdf');
    expect(result.pageCount).toBe(30);
    expect(mockAddPage).toHaveBeenCalledTimes(29);
    expect(mockAddImage).toHaveBeenCalledTimes(30);
  });

  it('supports cancelling PDF export via AbortSignal and handles errors cleanly', async () => {
    const conv = parseWhatsAppChat(DEMO_PERSONAL_CHAT);
    const stats = computeConversationAnalytics(conv);
    const deck = buildPersonalDeck({ conversation: conv, analytics: stats });

    const controller = new AbortController();
    const dummyEl = document.createElement('div');

    await expect(
      exportWrappedPdf({
        cards: deck,
        mode: 'personal',
        signal: controller.signal,
        renderCardElement: async (card) => {
          if (card.number === 3) controller.abort();
          return dummyEl;
        },
      })
    ).rejects.toMatchObject({ name: 'AbortError' });

    expect(mockOutput).not.toHaveBeenCalled();

    await expect(
      exportWrappedPdf({
        cards: deck,
        mode: 'personal',
        renderCardElement: async () => {
          throw new Error('Canvas capture failure');
        },
      })
    ).rejects.toThrow('Canvas capture failure');
  });

  it('supports switching between Story, List, and Grid views and opening a card in Story view', () => {
    const conv = parseWhatsAppChat(DEMO_PERSONAL_CHAT);
    const stats = computeConversationAnalytics(conv);
    const deck = buildPersonalDeck({ conversation: conv, analytics: stats });

    useAppStore.setState({
      conversation: conv,
      analytics: stats,
      cards: deck,
      currentCardIndex: 0,
      viewMode: 'story',
    });

    render(
      <MemoryRouter>
        <WrappedPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('tab', { name: 'List' }));
    expect(useAppStore.getState().viewMode).toBe('list');
    expect(
      screen.getByRole('button', { name: /Open card 6: The Conversation Marathon in Story View/i })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Grid' }));
    expect(useAppStore.getState().viewMode).toBe('grid');

    fireEvent.click(screen.getByRole('button', { name: /Open The Conversation Marathon in Story View/i }));
    expect(useAppStore.getState().viewMode).toBe('story');
    expect(useAppStore.getState().currentCardIndex).toBe(5);

    fireEvent.click(screen.getByRole('button', { name: /Download All 30 Cards as PDF/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('WhatsAppWrap_Personal_Wrapped.pdf')).toBeInTheDocument();
  });

  it('renders error and cancel controls in PdfExportModal', () => {
    const onCancel = vi.fn();
    render(
      <PdfExportModal
        open
        mode="group"
        totalCards={30}
        status="exporting"
        progress={{ current: 12, total: 30, cardTitle: 'The Voice Note Department' }}
        errorMessage=""
        onStartExport={vi.fn()}
        onCancelExport={onCancel}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText('Group Wrapped')).toBeInTheDocument();
    expect(screen.getByText('WhatsAppWrap_Group_Wrapped.pdf')).toBeInTheDocument();
    expect(screen.getByText('40%')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Cancel Export/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
