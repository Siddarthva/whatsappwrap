import { PARTICIPANT_COLORS } from '@/utils/constants';
import { getInitials } from '@/utils/format';
import { inferDateOrder, normalizeTimestamp } from '@/engine/normalization/timestampNormalizer';
import { normalizeMessage } from '@/engine/normalization/messageNormalizer';

const ANDROID_LINE_REGEX =
  /^[\u200e\u200f\ufeff]*(\d{1,4})[/.\-](\d{1,2})[/.\-](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:[\s\u202f\u00a0]*([APap][Mm]))?\s+[-–]\s+(.*)$/;

const IOS_LINE_REGEX =
  /^[\u200e\u200f\ufeff]*\[(\d{1,4})[/.\-](\d{1,2})[/.\-](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:[\s\u202f\u00a0]*([APap][Mm]))?\]\s+(.*)$/;

function matchHeaderLine(line) {
  const ios = IOS_LINE_REGEX.exec(line);
  if (ios) {
    return {
      platform: 'ios',
      p1: Number(ios[1]),
      p2: Number(ios[2]),
      p3: Number(ios[3]),
      hour: Number(ios[4]),
      minute: Number(ios[5]),
      second: ios[6] ? Number(ios[6]) : 0,
      meridiem: ios[7] ? ios[7].toUpperCase() : null,
      body: ios[8] || '',
    };
  }
  const android = ANDROID_LINE_REGEX.exec(line);
  if (android) {
    return {
      platform: 'android',
      p1: Number(android[1]),
      p2: Number(android[2]),
      p3: Number(android[3]),
      hour: Number(android[4]),
      minute: Number(android[5]),
      second: android[6] ? Number(android[6]) : 0,
      meridiem: android[7] ? android[7].toUpperCase() : null,
      body: android[8] || '',
    };
  }
  return null;
}

export function extractParticipants(messages) {
  const map = new Map();
  for (const msg of messages) {
    if (msg.isSystem || !msg.sender) continue;
    const dayKey = msg.timestamp.slice(0, 10);
    const existing = map.get(msg.sender);
    if (!existing) {
      map.set(msg.sender, {
        count: 1,
        first: msg.timestamp,
        last: msg.timestamp,
        days: new Set([dayKey]),
      });
    } else {
      existing.count += 1;
      if (msg.timestamp < existing.first) existing.first = msg.timestamp;
      if (msg.timestamp > existing.last) existing.last = msg.timestamp;
      existing.days.add(dayKey);
    }
  }

  return [...map.entries()]
    .sort((a, b) => b[1].count - a[1].count)
    .map(([name, meta], idx) => ({
      id: `p_${idx + 1}`,
      originalName: name,
      displayName: name,
      initials: getInitials(name),
      color: PARTICIPANT_COLORS[idx % PARTICIPANT_COLORS.length],
      messageCount: meta.count,
      firstMessageAt: meta.first,
      lastMessageAt: meta.last,
      activeDaysCount: meta.days.size,
    }));
}

export function inferConversationTitle(rawText, participants, mode, fallbackTitle) {
  if (fallbackTitle && fallbackTitle.trim()) {
    return fallbackTitle.replace(/\.txt$/i, '').replace(/^WhatsApp Chat with\s+/i, '').trim();
  }
  const createdMatch = rawText.match(/created group ["“]([^"”]+)["”]/i);
  if (createdMatch?.[1]) return createdMatch[1].trim();
  const subjectMatch = rawText.match(/changed the subject (?:from ["“][^"”]+["”] )?to ["“]([^"”]+)["”]/i);
  if (subjectMatch?.[1]) return subjectMatch[1].trim();
  if (mode === 'personal' && participants.length === 2) {
    return `${participants[0]} & ${participants[1]}`;
  }
  if (participants.length >= 3) {
    return `${participants.slice(0, 2).join(', ')} & ${participants.length - 2} more`;
  }
  return participants[0] || 'WhatsApp Conversation';
}

export function parseWhatsAppChat(rawText, options = {}) {
  const normalizedInput = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalizedInput.split('\n');
  const totalLines = lines.length;

  options.onProgress?.({ stage: 'Scanning message boundaries', percent: 20 });

  const matched = [];
  const dateSamples = [];
  let androidCount = 0;
  let iosCount = 0;

  for (let i = 0; i < totalLines; i++) {
    const line = lines[i];
    if (!line.trim() && matched.length === 0) continue;
    const header = matchHeaderLine(line);
    if (header) {
      if (header.platform === 'android') androidCount++;
      else iosCount++;
      dateSamples.push({ p1: header.p1, p2: header.p2, p3: header.p3 });
      matched.push({ lineIndex: i + 1, header });
    } else {
      matched.push({ lineIndex: i + 1, continuation: line });
    }
  }

  let platform = 'unknown';
  if (androidCount > 0 && iosCount === 0) platform = 'android';
  else if (iosCount > 0 && androidCount === 0) platform = 'ios';
  else if (androidCount > 0 && iosCount > 0) platform = 'mixed';

  const { order, ambiguous, label: detectedDateFormat } = inferDateOrder(dateSamples);
  options.onProgress?.({ stage: 'Normalizing timestamps and messages', percent: 60 });

  const rawEntries = [];
  let multilineContinuations = 0;
  let unparsedLines = 0;
  const sampleUnparsedLines = [];

  for (const item of matched) {
    if (item.header) {
      const ts = normalizeTimestamp(
        { p1: item.header.p1, p2: item.header.p2, p3: item.header.p3 },
        {
          hour: item.header.hour,
          minute: item.header.minute,
          second: item.header.second,
          meridiem: item.header.meridiem,
        },
        order
      );
      if (!ts.valid) {
        unparsedLines++;
        if (sampleUnparsedLines.length < 5) sampleUnparsedLines.push(lines[item.lineIndex - 1] || '');
        continue;
      }
      rawEntries.push({
        id: `msg_${rawEntries.length + 1}`,
        timestamp: ts.iso,
        epochMs: ts.epochMs,
        rawBody: item.header.body,
        lineNumber: item.lineIndex,
      });
    } else {
      const last = rawEntries[rawEntries.length - 1];
      if (last) {
        if (item.continuation.length > 0) {
          last.rawBody += `\n${item.continuation}`;
          multilineContinuations++;
        } else {
          last.rawBody += '\n';
        }
      } else if (item.continuation.trim().length > 0) {
        unparsedLines++;
        if (sampleUnparsedLines.length < 5) sampleUnparsedLines.push(item.continuation);
      }
    }
  }

  const messages = rawEntries.map((entry) => normalizeMessage(entry));
  options.onProgress?.({ stage: 'Identifying participants', percent: 85 });

  const participants = extractParticipants(messages);
  const mode = participants.length >= 3 ? 'group' : 'personal';

  const daySet = new Set();
  let systemMessagesCount = 0;
  let deletedMessagesCount = 0;
  let mediaPlaceholdersCount = 0;

  for (const m of messages) {
    if (m.isSystem) {
      systemMessagesCount++;
      continue;
    }
    daySet.add(m.timestamp.slice(0, 10));
    if (m.isDeleted) deletedMessagesCount++;
    if (m.type === 'media') mediaPlaceholdersCount++;
  }

  const warnings = [];
  if (messages.length === 0) {
    warnings.push('No standard WhatsApp timestamps found. Please check that your file is a .txt chat export.');
  }
  if (ambiguous && messages.length > 0) {
    warnings.push(`Date format was inferred as ${detectedDateFormat}.`);
  }
  if (participants.length === 1 && messages.length > 0) {
    warnings.push('Only 1 participant detected. Personal Wrapped works best with 2; Group Wrapped with 3+.');
  }

  const title = inferConversationTitle(
    normalizedInput,
    participants.map((p) => p.displayName),
    mode,
    options.title
  );

  options.onProgress?.({ stage: 'Parse complete', percent: 100 });

  return {
    id: `conv_${Date.now()}`,
    title,
    mode,
    participants,
    messages,
    diagnostics: {
      platform,
      detectedDateFormat,
      totalLines,
      parsedMessages: messages.length,
      multilineContinuations,
      unparsedLines,
      systemMessagesCount,
      deletedMessagesCount,
      mediaPlaceholdersCount,
      ambiguousDates: ambiguous,
      warnings,
      sampleUnparsedLines,
    },
    firstMessageAt: messages[0]?.timestamp || null,
    lastMessageAt: messages[messages.length - 1]?.timestamp || null,
    activeDays: daySet.size,
    isDemo: Boolean(options.isDemo),
  };
}
