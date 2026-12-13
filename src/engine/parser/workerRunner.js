import { computeConversationAnalytics } from '@/engine/analytics/analyticsEngine';
import { parseWhatsAppChat } from '@/engine/parser/whatsappParser';

export function parseChatAsync(rawText, options = {}) {
  if (typeof Worker === 'undefined') {
    return Promise.resolve(parseWhatsAppChat(rawText, options));
  }
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./analysisWorker.js', import.meta.url), { type: 'module' });
    const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    worker.onmessage = (event) => {
      const msg = event.data;
      if (msg.requestId !== requestId) return;
      if (msg.type === 'PROGRESS') {
        options.onProgress?.({ stage: msg.stage, percent: msg.percent });
      } else if (msg.type === 'PARSE_DONE') {
        worker.terminate();
        resolve(msg.result);
      } else if (msg.type === 'ERROR') {
        worker.terminate();
        reject(new Error(msg.error));
      }
    };

    worker.onerror = (err) => {
      worker.terminate();
      reject(new Error(err.message || 'Parser worker failed'));
    };

    worker.postMessage({
      type: 'PARSE',
      requestId,
      rawText,
      title: options.title,
      isDemo: options.isDemo,
    });
  });
}

export function computeAnalyticsAsync(conversation, config = {}) {
  if (typeof Worker === 'undefined') {
    return Promise.resolve(computeConversationAnalytics(conversation, config));
  }
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./analysisWorker.js', import.meta.url), { type: 'module' });
    const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    worker.onmessage = (event) => {
      const msg = event.data;
      if (msg.requestId !== requestId) return;
      if (msg.type === 'ANALYZE_DONE') {
        worker.terminate();
        resolve(msg.result);
      } else if (msg.type === 'ERROR') {
        worker.terminate();
        reject(new Error(msg.error));
      }
    };

    worker.onerror = (err) => {
      worker.terminate();
      reject(new Error(err.message || 'Analytics worker failed'));
    };

    worker.postMessage({
      type: 'ANALYZE',
      requestId,
      conversation,
      config,
    });
  });
}
