const EMOJI_REGEX = /\p{Extended_Pictographic}/gu;
const URL_REGEX = /https?:\/\/[^\s<>()]+/gi;

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'you', 'your', 'have', 'not', 'are', 'was',
  'but', 'from', 'they', 'will', 'what', 'when', 'where', 'who', 'why', 'how', 'all', 'can',
  'just', 'like', 'know', 'get', 'got', 'out', 'about', 'there', 'their', 'been', 'has', 'had',
  'she', 'him', 'his', 'her', 'its', 'our', 'more', 'some', 'time', 'very', 'only', 'than',
  'then', 'into', 'also', 'them', 'did', 'does', 'doing', 'done', 'yes', 'yeah', 'yep', 'nah',
  'okay', 'oka', 'lol', 'haha', 'hahaha', 'omg', 'bruh', 'bro', 'man', 'idk', 'tbh', 'imo',
  'were', 'would', 'could', 'should', 'because', 'really', 'going', 'gonna', 'wanna',
  'cant', 'dont', 'too', 'now', 'one', 'two', 'still', 'back', 'even', 'want', 'need',
  'make', 'made', 'much', 'way', 'well', 'here', 'come', 'came', 'take', 'took', 'see', 'saw',
  'good', 'great', 'right', 'think', 'actually', 'literally', 'maybe', 'though', 'something',
  'anything', 'nothing', 'everyone', 'http', 'https', 'www', 'com',
]);

export function extractEmojis(text) {
  const matches = String(text || '').match(EMOJI_REGEX);
  return matches || [];
}

export function extractUrls(text) {
  const matches = String(text || '').match(URL_REGEX);
  return matches || [];
}

export function extractDomain(urlString) {
  try {
    const cleaned = String(urlString).replace(/[.,!?;:'"]+$/, '');
    const parsed = new URL(cleaned);
    return parsed.hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return null;
  }
}

export function classifyDomain(domain) {
  if (/youtube\.com|youtu\.be|vimeo\.com|twitch\.tv|tiktok\.com/.test(domain)) return 'video';
  if (/instagram\.com|twitter\.com|x\.com|reddit\.com|facebook\.com|threads\.net|linkedin\.com/.test(domain))
    return 'social';
  if (/spotify\.com|music\.apple\.com|soundcloud\.com/.test(domain)) return 'music';
  if (/github\.com|gitlab\.com|stackoverflow\.com|vercel\.com|npmjs\.com|docs\./.test(domain)) return 'dev';
  if (/nytimes\.com|bbc\.|theguardian\.com|reuters\.com|medium\.com|substack\.com/.test(domain)) return 'news';
  if (/amazon\.|flipkart\.|ebay\.|etsy\.|myntra\.|shopify\./.test(domain)) return 'shopping';
  return 'other';
}

export function tokenizeWords(text) {
  const withoutUrls = String(text || '').replace(URL_REGEX, ' ');
  return withoutUrls
    .toLowerCase()
    .replace(/[^\p{L}\p{N}'\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

export function extractMeaningfulKeywords(text) {
  return tokenizeWords(text).filter((w) => w.length >= 3 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));
}

export function countLaughExpressions(text) {
  const matches = String(text || '')
    .toLowerCase()
    .match(/\b(ha(ha)+|he(he)+|lol+|lmao+|lmfao+|rofl+|dead+|crying+)\b|😂|🤣|💀|😭/gi);
  return matches ? matches.length : 0;
}

export function isApologyMessage(text) {
  return /\b(sorry|my bad|apologize|apologies|forgive me|i messed up|i was wrong|didn'?t mean to)\b/i.test(
    String(text || '')
  );
}

export function isQuestionMessage(text) {
  const str = String(text || '').trim();
  return (
    str.includes('?') ||
    /^(what|why|how|when|where|who|which|can you|do you|did you|are you|have you|anyone know)\b/i.test(str)
  );
}

export function isEmotionalSupportMessage(text) {
  return /\b(here for you|you got this|proud of you|take care|hope you feel|don'?t worry|it'?s okay|i'?m listening|sending hugs|rooting for you|stay strong|breathe|you'?re not alone|i understand)\b/i.test(
    String(text || '')
  );
}

export function isInstigationMessage(text) {
  return /\b(unpopular opinion|hot take|hear me out|controversial|be honest|rank|who is worse|defend this|fight me|spicy take)\b/i.test(
    String(text || '')
  );
}

export function isPlanningOrCancelMessage(text) {
  return /\b(reschedule|cancel|can'?t make it|rain check|next week|maybe later|running late|stuck|won'?t make it|meet at|dinner at|saturday|friday|sunday)\b/i.test(
    String(text || '')
  );
}

export function truncateQuote(text, maxLength = 200) {
  const singleLine = String(text || '').replace(/\s+/g, ' ').trim();
  if (singleLine.length <= maxLength) return singleLine;
  return `${singleLine.slice(0, maxLength - 1)}…`;
}
