import { APP_CONFIG } from '@/config/appConfig';

export const APP_NAME = import.meta.env.VITE_APP_NAME || APP_CONFIG.name;
export const APP_ENV = import.meta.env.VITE_APP_ENV || 'development';

export const PARTICIPANT_COLORS = [
  APP_CONFIG.theme.primary,
  APP_CONFIG.theme.secondary,
  APP_CONFIG.theme.accent,
  '#0D9488',
  '#059669',
  '#15803D',
  '#65A30D',
  '#061C15',
];

export const DEFAULT_ANALYTICS_CONFIG = {
  sessionGapHours: 6,
  responseTimeCapHours: 4,
  silenceObservationHours: 4,
  minMessagesForWinner: 5,
};
