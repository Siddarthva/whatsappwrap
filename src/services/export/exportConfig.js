import { APP_CONFIG } from '@/config/appConfig';

export const EXPORT_CONFIG = {
  // Base DOM render size (4:5 portrait aspect ratio)
  baseWidth: 720,
  baseHeight: 900,

  // Individual PNG target resolution: 720 * 3 = 2160 x 2700 (4:5)
  pngPixelRatio: APP_CONFIG.export.width / 720,
  targetPngWidth: APP_CONFIG.export.width,
  targetPngHeight: APP_CONFIG.export.height,
  quality: APP_CONFIG.export.quality,
  pdfCardsPerPage: APP_CONFIG.export.pdfCardsPerPage,

  // PDF page dimensions in mm matching exact 4:5 aspect ratio (1 card per page)
  pdfPageWidthMm: 216,
  pdfPageHeightMm: 270,
  pdfPagePixelRatio: 2,

  renderSettleMs: 55,
  betweenPagesYieldMs: 16,
};

export function getCardPngFilename(card) {
  const modeLabel = card?.mode === 'group' ? 'Group' : 'Personal';
  const num = String(card?.number || 1).padStart(2, '0');
  return `WhatsAppWrap_${modeLabel}_Card_${num}.png`;
}

export function getWrappedPdfFilename(mode) {
  const modeLabel = mode === 'group' ? 'Group' : 'Personal';
  return `WhatsAppWrap_${modeLabel}_Wrapped.pdf`;
}
