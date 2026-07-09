import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FieldKey } from './content';

export type Ease = 'new' | 'learning' | 'review' | 'mastered';
export type Rating = 'again' | 'good' | 'easy';

export type FieldAccuracy = Partial<Record<FieldKey, { seen: number; correct: number }>>;

export type HistoryEntry = {
  reviewed_at: number;
  blanked_fields: FieldKey[];
  result: Rating;
};

export type CardProgress = {
  ease_state: Ease;
  interval_days: number;
  ease_factor: number;
  due_at: number;
  streak: number;
  field_accuracy: FieldAccuracy;
  flags: { revise_later: boolean; exam_day: boolean };
  history: HistoryEntry[];
};

const STORE_KEY = 'practicals.progress.v1';
let cache: Record<string, CardProgress> = {};
const listeners = new Set<() => void>();

function defaultProgress(): CardProgress {
  return {
    ease_state: 'new',
    interval_days: 0,
    ease_factor: 2.5,
    due_at: Date.now(),
    streak: 0,
    field_accuracy: {},
    flags: { revise_later: false, exam_day: false },
    history: [],
  };
}

function notify() {
  listeners.forEach((fn) => fn());
}

async function persist() {
  try {
    await AsyncStorage.setItem(STORE_KEY, JSON.stringify(cache));
  } catch {
    // ignore
  }
}

export async function initProgressStore(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(STORE_KEY);
    cache = raw ? (JSON.parse(raw) as Record<string, CardProgress>) : {};
  } catch {
    cache = {};
  }
}

export function subscribeToProgress(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getAllProgress(): Record<string, CardProgress> {
  return cache;
}

export function getProgress(cardId: string): CardProgress {
  return cache[cardId] ?? defaultProgress();
}

function schedule(prev: CardProgress, rating: Rating): CardProgress {
  const now = Date.now();
  let { interval_days, ease_factor, ease_state, streak } = prev;
  if (rating === 'again') {
    interval_days = 0;
    ease_factor = Math.max(1.3, ease_factor - 0.2);
    ease_state = 'learning';
    streak = 0;
  } else if (rating === 'good') {
    if (interval_days === 0) interval_days = 1;
    else if (interval_days === 1) interval_days = 3;
    else interval_days = Math.round(interval_days * ease_factor);
    ease_state = interval_days >= 21 ? 'mastered' : 'review';
    streak += 1;
  } else {
    if (interval_days === 0) interval_days = 4;
    else interval_days = Math.round(interval_days * ease_factor * 1.3);
    ease_factor = Math.min(3.0, ease_factor + 0.15);
    ease_state = interval_days >= 21 ? 'mastered' : 'review';
    streak += 1;
  }
  return {
    ...prev,
    interval_days,
    ease_factor,
    ease_state,
    streak,
    due_at: now + interval_days * 24 * 60 * 60 * 1000,
  };
}

export function logReview(cardId: string, rating: Rating, blanked: FieldKey[]) {
  const prev = getProgress(cardId);
  const next = schedule(prev, rating);
  const accuracy = { ...prev.field_accuracy };
  for (const f of blanked) {
    const entry = accuracy[f] ?? { seen: 0, correct: 0 };
    entry.seen += 1;
    if (rating !== 'again') entry.correct += 1;
    accuracy[f] = entry;
  }
  next.field_accuracy = accuracy;
  next.history = [
    ...prev.history,
    { reviewed_at: Date.now(), blanked_fields: blanked, result: rating },
  ].slice(-50);
  cache[cardId] = next;
  notify();
  persist();
}

export function toggleFlag(cardId: string, flag: 'revise_later' | 'exam_day') {
  const prev = getProgress(cardId);
  cache[cardId] = {
    ...prev,
    flags: { ...prev.flags, [flag]: !prev.flags[flag] },
  };
  notify();
  persist();
}
