import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FieldKey } from './content';

export type SessionDeck = 'all' | 'continue' | 'random' | 'weak' | 'revise' | 'exam' | 'new';

export type ActiveSession = {
  id: string;
  subject: string;
  deck: SessionDeck;
  hidden: FieldKey[];
  ctx: 0 | 1;
  index: number;
  revealedCount: number;
  rated: boolean;
  completed: { again: number; good: number; easy: number };
  deckIds: string[];
  status: 'active' | 'done';
  startedAt: number;
  updatedAt: number;
  completedAt?: number;
};

export type LastSession = {
  subject: string;
  deck: SessionDeck;
  hidden: FieldKey[];
  ctx: 0 | 1;
};

const SESSION_KEY = 'practicals.active-session.v1';
const LAST_KEY = 'practicals.last-session.v1';

// In-memory cache for synchronous reads
let sessionCache: ActiveSession | null = null;
let lastSessionCache: LastSession | null = null;

export async function initSessionStore(): Promise<void> {
  try {
    const [rawSession, rawLast] = await Promise.all([
      AsyncStorage.getItem(SESSION_KEY),
      AsyncStorage.getItem(LAST_KEY),
    ]);
    sessionCache = rawSession ? (JSON.parse(rawSession) as ActiveSession) : null;
    lastSessionCache = rawLast ? (JSON.parse(rawLast) as LastSession) : null;
  } catch {
    sessionCache = null;
    lastSessionCache = null;
  }
}

export function readActiveSession(): ActiveSession | null {
  return sessionCache;
}

export function readLastSession(subject?: string): LastSession | null {
  if (subject && lastSessionCache?.subject !== subject) return null;
  return lastSessionCache;
}

export function writeActiveSession(session: ActiveSession): void {
  sessionCache = session;
  AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session)).catch(() => {});
}

export function writeLastSession(session: LastSession): void {
  lastSessionCache = session;
  AsyncStorage.setItem(LAST_KEY, JSON.stringify(session)).catch(() => {});
}

export function clearActiveSession(): void {
  sessionCache = null;
  AsyncStorage.removeItem(SESSION_KEY).catch(() => {});
}

export function createActiveSession(params: {
  id: string;
  subject: string;
  deck: SessionDeck;
  hidden: FieldKey[];
  ctx: 0 | 1;
  index?: number;
  revealedCount?: number;
  rated?: boolean;
  completed?: { again: number; good: number; easy: number };
  deckIds?: string[];
  status?: ActiveSession['status'];
  startedAt?: number;
}): ActiveSession {
  return {
    id: params.id,
    subject: params.subject,
    deck: params.deck,
    hidden: params.hidden,
    ctx: params.ctx,
    index: params.index ?? 0,
    revealedCount: params.revealedCount ?? 0,
    rated: params.rated ?? false,
    completed: params.completed ?? { again: 0, good: 0, easy: 0 },
    deckIds: params.deckIds ?? [],
    status: params.status ?? 'active',
    startedAt: params.startedAt ?? Date.now(),
    updatedAt: Date.now(),
  };
}
