const DELETED_PATTERNS = [
  /^this message was deleted\.?$/i,
  /^you deleted this message\.?$/i,
  /^this message was deleted by an admin\.?$/i,
  /^message deleted\.?$/i,
];

const MEDIA_PATTERNS = [
  { pattern: /^<media omitted>$/i, category: 'unknown_media' },
  { pattern: /^media omitted$/i, category: 'unknown_media' },
  { pattern: /^image omitted$/i, category: 'image' },
  { pattern: /^photo omitted$/i, category: 'image' },
  { pattern: /^video omitted$/i, category: 'video' },
  { pattern: /^audio omitted$/i, category: 'voice_note' },
  { pattern: /^voice note omitted$/i, category: 'voice_note' },
  { pattern: /^sticker omitted$/i, category: 'sticker' },
  { pattern: /^gif omitted$/i, category: 'gif' },
  { pattern: /^document omitted$/i, category: 'document' },
  { pattern: /^contact card omitted$/i, category: 'contact' },
  { pattern: /^location:?\s*https?:\/\//i, category: 'location' },
  { pattern: /\.(jpg|jpeg|png|heic)\s*\(file attached\)$/i, category: 'image' },
  { pattern: /\.(mp4|mov|mkv|3gp)\s*\(file attached\)$/i, category: 'video' },
  { pattern: /(^ptt-|\.(opus|ogg|m4a|mp3|aac)\s*\(file attached\)$)/i, category: 'voice_note' },
  { pattern: /(^stk-|\.webp\s*\(file attached\)$)/i, category: 'sticker' },
  { pattern: /\.gif\s*\(file attached\)$/i, category: 'gif' },
  { pattern: /\.(pdf|docx?|xlsx?|pptx?|txt|zip|csv)\s*\(file attached\)$/i, category: 'document' },
  { pattern: /\.vcf\s*\(file attached\)$/i, category: 'contact' },
];

const SYSTEM_PATTERNS = [
  /messages and calls are end-to-end encrypted/i,
  /created group ["“]/i,
  /\badded\b.+\bto\b/i,
  /\bjoined using this group'?s invite link\b/i,
  /\bleft$/i,
  /\bremoved\b/i,
  /\bchanged the subject (from|to)\b/i,
  /\bchanged this group'?s icon\b/i,
  /\bchanged the group description\b/i,
  /\byour security code with\b.+\bchanged\b/i,
  /\byou were added\b/i,
  /\byou created group\b/i,
  /\byou joined using\b/i,
  /\bnow an admin\b/i,
  /\bno longer an admin\b/i,
  /\bturned on disappearing messages\b/i,
  /\bturned off disappearing messages\b/i,
  /\bmissed (voice|video|group) call\b/i,
  /\bthis chat is with a business account\b/i,
  /\bwaiting for this message\b/i,
  /\bpinned a message\b/i,
];

export function cleanInvisibleChars(text) {
  return String(text || '').replace(/[\u200e\u200f\u202a-\u202e\ufeff]/g, '').trim();
}

export function isDeletedMessage(rawText) {
  const cleaned = cleanInvisibleChars(rawText);
  return DELETED_PATTERNS.some((p) => p.test(cleaned));
}

export function detectMediaType(rawText) {
  const cleaned = cleanInvisibleChars(rawText);
  for (const { pattern, category } of MEDIA_PATTERNS) {
    if (pattern.test(cleaned)) return category;
  }
  return null;
}

export function isSystemEvent(rawBody, hasSenderColon) {
  if (!hasSenderColon) return true;
  const cleaned = cleanInvisibleChars(rawBody);
  return SYSTEM_PATTERNS.some((p) => p.test(cleaned));
}

export function splitSenderAndBody(rawBody) {
  const cleaned = String(rawBody || '').replace(/^[\u200e\u200f\ufeff]+/, '');
  const colonIdx = cleaned.indexOf(': ');
  if (colonIdx <= 0) {
    return { sender: null, text: cleaned, hasSenderColon: false };
  }
  const candidateSender = cleaned.slice(0, colonIdx).trim();
  const candidateText = cleaned.slice(colonIdx + 2);
  if (
    candidateSender.length > 65 ||
    /https?:\/\//i.test(candidateSender) ||
    isSystemEvent(cleaned, true)
  ) {
    return { sender: null, text: cleaned, hasSenderColon: false };
  }
  return { sender: candidateSender, text: candidateText, hasSenderColon: true };
}

export function normalizeMessage(entry) {
  const { sender, text, hasSenderColon } = splitSenderAndBody(entry.rawBody);
  const sys = sender === null || isSystemEvent(entry.rawBody, hasSenderColon);

  if (sys) {
    return {
      id: entry.id,
      sender: null,
      timestamp: entry.timestamp,
      epochMs: entry.epochMs,
      text: text.trim(),
      type: 'system',
      isSystem: true,
      isDeleted: false,
      mediaType: null,
      lineNumber: entry.lineNumber,
    };
  }

  if (isDeletedMessage(text)) {
    return {
      id: entry.id,
      sender,
      timestamp: entry.timestamp,
      epochMs: entry.epochMs,
      text: cleanInvisibleChars(text),
      type: 'deleted',
      isSystem: false,
      isDeleted: true,
      mediaType: null,
      lineNumber: entry.lineNumber,
    };
  }

  const mediaType = detectMediaType(text);
  if (mediaType) {
    return {
      id: entry.id,
      sender,
      timestamp: entry.timestamp,
      epochMs: entry.epochMs,
      text: cleanInvisibleChars(text),
      type: 'media',
      isSystem: false,
      isDeleted: false,
      mediaType,
      lineNumber: entry.lineNumber,
    };
  }

  return {
    id: entry.id,
    sender,
    timestamp: entry.timestamp,
    epochMs: entry.epochMs,
    text,
    type: 'text',
    isSystem: false,
    isDeleted: false,
    mediaType: null,
    lineNumber: entry.lineNumber,
  };
}
