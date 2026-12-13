import { create } from 'zustand';
import { APP_CONFIG } from '@/config/appConfig';
import {
  loadLatestWrappedSession,
  saveWrappedSession,
  wipeAllLocalData,
} from '@/services/storage/indexedDb';

export const useAppStore = create((set, get) => ({
  initialized: false,
  aiConsentGranted: false,

  rawText: '',
  sourceFileName: '',
  conversation: null,
  selectedModeOverride: null,
  analytics: null,
  cards: [],
  aiWarnings: [],
  analysisProgress: { stage: 'Idle', percent: 0, stepIndex: 0 },
  currentCardIndex: 0,
  viewMode: 'story', // 'story' | 'list' | 'grid'

  async initApp() {
    if (get().initialized) return;
    const latestSession = await loadLatestWrappedSession();
    const updates = { initialized: true };
    if (latestSession && get().cards.length === 0) {
      updates.analytics = latestSession.analytics;
      updates.cards = latestSession.cards;
      updates.conversation = {
        id: latestSession.id,
        title: latestSession.title,
        mode: latestSession.mode,
        participants: latestSession.analytics.participants.map((p, idx) => ({
          id: p.participantId || `p_${idx + 1}`,
          originalName: p.name,
          displayName: p.name,
          initials: p.name.slice(0, 2).toUpperCase(),
          color: p.color,
          messageCount: p.totalMessages,
        })),
        messages: [],
        diagnostics: { warnings: [] },
        firstMessageAt: latestSession.analytics.firstMessageAt,
        lastMessageAt: latestSession.analytics.lastMessageAt,
        activeDays: latestSession.analytics.activeDays,
      };
    }
    set(updates);
  },

  setAiConsentGranted(granted) {
    set({ aiConsentGranted: Boolean(granted) });
  },

  setParsedImport({ rawText, sourceFileName, conversation }) {
    set({
      rawText,
      sourceFileName,
      conversation,
      selectedModeOverride: conversation.mode,
      analytics: null,
      cards: [],
      aiWarnings: [],
      currentCardIndex: 0,
      viewMode: 'story',
    });
  },

  setModeOverride(mode) {
    const conv = get().conversation;
    if (!conv) return;
    set({
      selectedModeOverride: mode,
      conversation: { ...conv, mode },
    });
  },

  setAnalysisProgress(progress) {
    set({ analysisProgress: progress });
  },

  async setGeneratedDeck({ analytics, cards, aiWarnings = [] }) {
    set({
      analytics,
      cards,
      aiWarnings,
      rawText: '', // Discard raw chat text immediately once sanitized cards & analytics are built
      currentCardIndex: 0,
      viewMode: 'story',
    });
    const { conversation } = get();
    if (APP_CONFIG.storage.enabled && APP_CONFIG.storage.saveGeneratedCards && conversation) {
      await saveWrappedSession({
        conversation,
        analytics,
        cards,
      });
    }
  },

  setCurrentCardIndex(index) {
    const total = get().cards.length || 30;
    const clamped = Math.max(0, Math.min(total - 1, index));
    set({ currentCardIndex: clamped });
  },

  setViewMode(mode) {
    set({ viewMode: mode });
  },

  clearCurrentSession() {
    set({
      aiConsentGranted: false,
      rawText: '',
      sourceFileName: '',
      conversation: null,
      selectedModeOverride: null,
      analytics: null,
      cards: [],
      aiWarnings: [],
      currentCardIndex: 0,
      viewMode: 'story',
    });
  },

  async resetAllData() {
    await wipeAllLocalData();
    set({
      aiConsentGranted: false,
      rawText: '',
      sourceFileName: '',
      conversation: null,
      selectedModeOverride: null,
      analytics: null,
      cards: [],
      aiWarnings: [],
      currentCardIndex: 0,
      viewMode: 'story',
    });
  },
}));
