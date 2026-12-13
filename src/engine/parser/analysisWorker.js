import { computeConversationAnalytics } from '@/engine/analytics/analyticsEngine';
import { parseWhatsAppChat } from '@/engine/parser/whatsappParser';

self.onmessage = (event) => {
  const { type, requestId, rawText, title, isDemo, conversation, config } = event.data;
  try {
    if (type === 'PARSE') {
      const parsed = parseWhatsAppChat(rawText, {
        title,
        isDemo,
        onProgress: (p) => {
          self.postMessage({ type: 'PROGRESS', requestId, stage: p.stage, percent: p.percent });
        },
      });
      self.postMessage({ type: 'PARSE_DONE', requestId, result: parsed });
    } else if (type === 'ANALYZE') {
      const analytics = computeConversationAnalytics(conversation, config);
      self.postMessage({ type: 'ANALYZE_DONE', requestId, result: analytics });
    }
  } catch (err) {
    self.postMessage({
      type: 'ERROR',
      requestId,
      error: err instanceof Error ? err.message : 'Worker failure',
    });
  }
};
