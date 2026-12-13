import { jsPDF } from 'jspdf';
import { sanitizeCard } from '@/engine/privacy/contentGuard';
import { EXPORT_CONFIG, getWrappedPdfFilename } from './exportConfig';
import { captureCardPngDataUrl } from './exportCard';
import { delayMs, throwIfAborted, triggerBlobDownload } from './exportUtils';

export async function exportWrappedPdf({
  cards,
  mode,
  renderCardElement,
  onProgress,
  signal,
  pixelRatio = EXPORT_CONFIG.pdfPagePixelRatio,
}) {
  if (!Array.isArray(cards) || cards.length === 0) {
    throw new Error('No Wrapped cards available to export.');
  }

  const orderedCards = [...cards].sort((a, b) => a.number - b.number);
  const { pdfPageWidthMm, pdfPageHeightMm } = EXPORT_CONFIG;

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [pdfPageWidthMm, pdfPageHeightMm],
    compress: true,
  });

  for (let i = 0; i < orderedCards.length; i++) {
    throwIfAborted(signal);
    const card = orderedCards[i];
    const { violations } = sanitizeCard(card);
    if (violations.length > 0) {
      throw new Error(`Card ${card.number} failed privacy validation before PDF export.`);
    }
    onProgress?.({
      current: i + 1,
      total: orderedCards.length,
      cardTitle: card.title,
    });

    const element = await renderCardElement(card);
    throwIfAborted(signal);

    const pngDataUrl = await captureCardPngDataUrl(element, { pixelRatio });
    throwIfAborted(signal);

    if (i > 0) {
      pdf.addPage([pdfPageWidthMm, pdfPageHeightMm], 'portrait');
    }

    pdf.addImage(pngDataUrl, 'PNG', 0, 0, pdfPageWidthMm, pdfPageHeightMm, undefined, 'FAST');

    // Yield briefly between pages so UI remains responsive and GC can reclaim image buffers
    await delayMs(EXPORT_CONFIG.betweenPagesYieldMs);
  }

  throwIfAborted(signal);

  const filename = getWrappedPdfFilename(mode || orderedCards[0].mode);
  const pdfBlob = pdf.output('blob');
  triggerBlobDownload(pdfBlob, filename);

  return {
    filename,
    pageCount: orderedCards.length,
    mode: mode || orderedCards[0].mode,
  };
}
