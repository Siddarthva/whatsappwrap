import { toPng } from 'html-to-image';
import { sanitizeCard } from '@/engine/privacy/contentGuard';
import { EXPORT_CONFIG, getCardPngFilename } from './exportConfig';
import {
  buildShareCaption,
  dataUrlToBlob,
  triggerBlobDownload,
  waitForExportReadiness,
} from './exportUtils';

export async function captureCardPngDataUrl(
  element,
  { pixelRatio = EXPORT_CONFIG.pngPixelRatio } = {}
) {
  if (!element) {
    throw new Error('Export container is not mounted.');
  }

  await waitForExportReadiness(element);

  return toPng(element, {
    width: EXPORT_CONFIG.baseWidth,
    height: EXPORT_CONFIG.baseHeight,
    pixelRatio,
    cacheBust: true,
    style: {
      margin: '0',
      transform: 'none',
    },
  });
}

export async function exportIndividualCardPng(element, card, options = {}) {
  const { violations } = sanitizeCard(card);
  if (violations.length > 0) {
    throw new Error('Card failed privacy content validation before PNG export.');
  }
  const pixelRatio = options.pixelRatio ?? EXPORT_CONFIG.pngPixelRatio;
  const dataUrl = await captureCardPngDataUrl(element, { pixelRatio });
  const blob = await dataUrlToBlob(dataUrl);
  const filename = getCardPngFilename(card);
  triggerBlobDownload(blob, filename);
  return { filename, width: EXPORT_CONFIG.baseWidth * pixelRatio, height: EXPORT_CONFIG.baseHeight * pixelRatio };
}

export async function shareIndividualCard(element, card, options = {}) {
  const pixelRatio = options.pixelRatio ?? EXPORT_CONFIG.pngPixelRatio;
  const dataUrl = await captureCardPngDataUrl(element, { pixelRatio });
  const blob = await dataUrlToBlob(dataUrl);
  const filename = getCardPngFilename(card);

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    const file = new File([blob], filename, { type: 'image/png' });
    if (!navigator.canShare || navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: `WhatsAppWrap — ${card.title}`,
        text: buildShareCaption(card),
        files: [file],
      });
      return { mode: 'shared', filename };
    }
  }

  triggerBlobDownload(blob, filename);
  return { mode: 'downloaded', filename };
}
