import { EXPORT_CONFIG } from './exportConfig';

export function buildShareCaption(card) {
  return `WhatsAppWrap • #${String(card.number).padStart(2, '0')} ${card.title}\n${card.mainStat.value} — ${card.mainStat.label}\nGenerated 100% locally in the browser.`;
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function dataUrlToBlob(dataUrl) {
  const response = await fetch(dataUrl);
  return await response.blob();
}

export function nextAnimationFrame() {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 16);
    }
  });
}

export function delayMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function waitForExportReadiness(containerElement, settleMs = EXPORT_CONFIG.renderSettleMs) {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font API errors in non-standard environments
    }
  }

  if (containerElement) {
    const images = Array.from(containerElement.querySelectorAll('img'));
    await Promise.all(
      images.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((res) => {
              img.addEventListener('load', res, { once: true });
              img.addEventListener('error', res, { once: true });
            })
      )
    );
  }

  await nextAnimationFrame();
  await delayMs(settleMs);
}

export function throwIfAborted(signal) {
  if (signal?.aborted) {
    const err = new Error('Export cancelled by user.');
    err.name = 'AbortError';
    throw err;
  }
}
