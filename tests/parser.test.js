import { describe, expect, it } from 'vitest';
import { parseWhatsAppChat } from '@/engine/parser/whatsappParser';

describe('WhatsApp Parser Engine', () => {
  it('parses Android 24h & 12h exports, multiline text, colons, media, and deleted markers', () => {
    const sample = `14/05/2025, 22:14 - Messages and calls are end-to-end encrypted.
14/05/2025, 22:15 - Maya: Look at this link: https://example.com:8080/test
Line two of the same message
14/05/2025, 10:18 PM - Liam: <Media omitted>
14/05/2025, 10:19 PM - Maya: This message was deleted
14/05/2025, 10:20 PM - Liam: PTT-20250514-WA0001.opus (file attached)`;

    const parsed = parseWhatsAppChat(sample);
    expect(parsed.mode).toBe('personal');
    expect(parsed.participants).toHaveLength(2);
    expect(parsed.diagnostics.systemMessagesCount).toBe(1);
    expect(parsed.diagnostics.deletedMessagesCount).toBe(1);
    expect(parsed.diagnostics.mediaPlaceholdersCount).toBe(2);
    expect(parsed.diagnostics.multilineContinuations).toBe(1);

    const textMsg = parsed.messages.find((m) => m.type === 'text');
    expect(textMsg.sender).toBe('Maya');
    expect(textMsg.text).toContain('Line two of the same message');
    expect(textMsg.text).toContain('https://example.com:8080/test');
  });

  it('parses iOS bracketed exports with invisible marks and detects group mode', () => {
    const sample = `\u200e[10/01/2025, 18:02:11] Aarav created group "Squad"
[10/01/2025, 18:05:00] Aarav: Hey team
[10/01/2025, 18:05:45] Zara: image omitted
[10/01/2025, 18:06:12] Noah: On my way!`;

    const parsed = parseWhatsAppChat(sample);
    expect(parsed.diagnostics.platform).toBe('ios');
    expect(parsed.mode).toBe('group');
    expect(parsed.title).toBe('Squad');
    expect(parsed.participants).toHaveLength(3);
  });

  it('produces diagnostics for invalid/unparseable text without crashing', () => {
    const parsed = parseWhatsAppChat('Just random text\nWithout timestamps');
    expect(parsed.messages).toHaveLength(0);
    expect(parsed.diagnostics.warnings.length).toBeGreaterThan(0);
  });

  it('supports multiple date formats (YYYY-MM-DD, MM/DD/YY, DD.MM.YY) and empty exports', () => {
    const empty = parseWhatsAppChat('');
    expect(empty.messages).toHaveLength(0);
    expect(empty.participants).toHaveLength(0);

    const ymd = parseWhatsAppChat('2025-05-14, 09:30 - Alice: ISO date check\n2025-05-14, 09:31 - Bob: Confirmed');
    expect(ymd.diagnostics.detectedDateFormat).toBe('YYYY-MM-DD');
    expect(ymd.messages[0].timestamp).toBe('2025-05-14T09:30:00');

    const dotDmy = parseWhatsAppChat('24.08.25, 14:05 - Alice: Dot separator\n24.08.25, 14:06 - Bob: Nice');
    expect(dotDmy.diagnostics.detectedDateFormat).toBe('DD/MM/YYYY');
    expect(dotDmy.messages[0].timestamp).toBe('2025-08-24T14:05:00');
  });

  it('handles 50,000+ messages efficiently', () => {
    const lines = [];
    for (let i = 0; i < 50000; i++) {
      const sender = i % 2 === 0 ? 'Alex' : 'Jordan';
      const min = String(i % 60).padStart(2, '0');
      const hr = String(Math.floor((i / 60) % 24)).padStart(2, '0');
      lines.push(`15/06/2025, ${hr}:${min} - ${sender}: Message number ${i} lol`);
    }
    const start = performance.now();
    const parsed = parseWhatsAppChat(lines.join('\n'));
    const elapsed = performance.now() - start;

    expect(parsed.messages).toHaveLength(50000);
    expect(elapsed).toBeLessThan(5000);
  });
});
