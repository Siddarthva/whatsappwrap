export const APP_CONFIG = {
  name: 'WhatsAppWrap',

  theme: {
    name: 'Sage Mist & Emerald',
    primary: '#075E45',
    secondary: '#128C5E',
    accent: '#25D366',
    mint: '#B9F5D0',
    background: '#E8F7EF',
    surface: '#FFFFFF',
    text: '#14231B',
    muted: '#748078',
  },

  animation: {
    intensity: 'subtle',
    enabled: true,
    respectReducedMotion: true,
  },

  export: {
    format: 'png',
    aspectRatio: '4:5',
    width: 2160,
    height: 2700,
    quality: 1,
    pdfCardsPerPage: 1,
  },

  groq: {
    enabled: true,
    provider: 'groq',
    model: 'openai/gpt-oss-120b',
    requireConsent: true,
    anonymizeParticipants: true,
    roastIntensity: 'medium',
    contextTokenBudget: 5500,
  },

  storage: {
    enabled: true,
    provider: 'indexeddb',
    saveGeneratedCards: true,
  },
};
