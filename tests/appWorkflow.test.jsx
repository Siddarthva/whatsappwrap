import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PrivacyModal } from '@/components/common/PrivacyModal';
import { AppLayout } from '@/components/layout/AppLayout';
import { computeConversationAnalytics } from '@/engine/analytics/analyticsEngine';
import { parseWhatsAppChat } from '@/engine/parser/whatsappParser';
import { buildPersonalDeck } from '@/features/personal/registry';
import { ChooseTypePage } from '@/pages/ChooseTypePage';
import { ImportPage } from '@/pages/ImportPage';
import { WrappedPage } from '@/pages/WrappedPage';
import { runGroqAnalysis } from '@/services/ai/groqAnalysis';
import { useAppStore } from '@/store/useAppStore';
import { DEMO_GROUP_CHAT, DEMO_PERSONAL_CHAT } from '@/utils/demoData';

describe('WhatsAppWrap End-to-End UI Workflows & Privacy Controls', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAppStore.setState({
      aiConsentGranted: false,
      conversation: null,
      analytics: null,
      cards: [],
      currentCardIndex: 0,
      viewMode: 'story',
    });
  });

  it('keeps minimal navigation without any Settings links and supports PrivacyModal wipe', async () => {
    const { unmount } = render(
      <MemoryRouter>
        <AppLayout>
          <div>Main Body</div>
        </AppLayout>
      </MemoryRouter>
    );

    expect(screen.queryByText(/^Settings$/i)).toBeNull();
    expect(screen.getByRole('link', { name: /Create Wrapped/i })).toBeInTheDocument();
    expect(screen.getByText(/Made with ❤️ by/i)).toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter>
        <PrivacyModal open onClose={() => {}} />
      </MemoryRouter>
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Delete All Local Data/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/All locally stored IndexedDB cards and session data were deleted/i)
      ).toBeInTheDocument();
    });
  });

  it('validates invalid and valid .txt file uploads on ImportPage', async () => {
    render(
      <MemoryRouter>
        <ImportPage />
      </MemoryRouter>
    );

    const fileInput = screen.getByLabelText(/Upload WhatsApp chat \.txt file/i);

    const badFile = new File(['hello'], 'notes.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    await waitFor(() => {
      expect(screen.getByText(/Only WhatsApp \.txt chat exports are supported/i)).toBeInTheDocument();
    });

    const goodFile = new File([DEMO_PERSONAL_CHAT], 'chat.txt', { type: 'text/plain' });
    if (!goodFile.text) {
      goodFile.text = async () => DEMO_PERSONAL_CHAT;
    }
    fireEvent.change(fileInput, { target: { files: [goodFile] } });

    await waitFor(() => {
      expect(screen.getByText(/Chat parsed cleanly/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Choose Conversation Type/i })).toBeInTheDocument();
  });

  it('recommends Personal or Group mode on ChooseTypePage, allows override, and captures Groq consent', () => {
    const groupConv = parseWhatsAppChat(DEMO_GROUP_CHAT);
    useAppStore.setState({ conversation: groupConv });

    render(
      <MemoryRouter>
        <ChooseTypePage />
      </MemoryRouter>
    );

    expect(screen.getByText(/Recommended/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Personal Wrapped/i }));
    expect(useAppStore.getState().conversation.mode).toBe('personal');

    const consentBox = screen.getByRole('checkbox');
    expect(consentBox).not.toBeChecked();
    fireEvent.click(consentBox);
    expect(useAppStore.getState().aiConsentGranted).toBe(true);
  });

  it('supports keyboard navigation, first/last card bounds, and preserves analytics across view switches', () => {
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

    expect(screen.getByRole('button', { name: 'Previous card' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next card' })).not.toBeDisabled();

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(useAppStore.getState().currentCardIndex).toBe(1);
    expect(screen.getAllByText('02 / 30').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Jump to card 30/i }));
    expect(useAppStore.getState().currentCardIndex).toBe(29);
    expect(screen.getByRole('button', { name: 'Next card' })).toBeDisabled();

    fireEvent.click(screen.getByRole('tab', { name: 'List' }));
    expect(useAppStore.getState().viewMode).toBe('list');
    expect(useAppStore.getState().analytics).toBe(stats);
  });

  it('enforces explicit consent before calling Groq AI', async () => {
    const conv = parseWhatsAppChat(DEMO_PERSONAL_CHAT);
    const stats = computeConversationAnalytics(conv);
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const res = await runGroqAnalysis({
      conversation: conv,
      analytics: stats,
      aiConsentGranted: false,
    });

    expect(res.enabled).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
