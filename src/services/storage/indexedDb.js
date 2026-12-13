import Dexie from 'dexie';
import { APP_CONFIG } from '@/config/appConfig';

export const db = new Dexie('whatsappwrap_db');

db.version(1).stores({
  sessions: 'id, mode, createdAt',
});

export async function saveWrappedSession({ conversation, analytics, cards }) {
  if (!APP_CONFIG.storage.enabled || !APP_CONFIG.storage.saveGeneratedCards) return;
  try {
    await db.sessions.put({
      id: conversation.id,
      title: conversation.title,
      mode: conversation.mode,
      createdAt: new Date().toISOString(),
      totalMessages: analytics.totalMessages,
      participantCount: analytics.participants.length,
      analytics,
      cards,
    });
  } catch {
    // Ignore in restricted storage contexts
  }
}

export async function loadLatestWrappedSession() {
  if (!APP_CONFIG.storage.enabled) return null;
  try {
    const rows = await db.sessions.orderBy('createdAt').reverse().limit(1).toArray();
    return rows[0] || null;
  } catch {
    return null;
  }
}

export async function wipeAllLocalData() {
  try {
    await db.sessions.clear();
  } catch {
    // Ignore
  }
}
