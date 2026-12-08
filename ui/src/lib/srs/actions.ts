// Mutations of the scheduling store. Each action commits a new immutable
// snapshot, so useSyncExternalStore re-renders exactly once per change.
import { rateCard } from "./engine";
import { dayKey } from "./format";
import { MAX_DAILY, commit, countByState, getSnapshot, setUndoMark, takeUndoMark } from "./store";
import { emptyStats } from "./types";
import type { Grade, SrsSettings, SrsStats, StoredCard } from "./types";

function trimDaily(daily: Record<string, number>): Record<string, number> {
  const keys = Object.keys(daily);
  if (keys.length <= MAX_DAILY) return daily;
  const drop = new Set(keys.sort().slice(0, keys.length - MAX_DAILY));
  return Object.fromEntries(Object.entries(daily).filter(([k]) => !drop.has(k)));
}

/**
 * Rate a sentence (1 Again / 2 Hard / 3 Good / 4 Easy) and write the schedule.
 * `timeMs` is the time spent on this card, added to the lifetime total.
 * Returns the updated card so callers can decide whether to requeue it.
 */
export function recordReview(sentenceId: string, grade: Grade, now: Date, timeMs = 0): StoredCard {
  const s = getSnapshot();
  const prev = s.cards[sentenceId];
  const card = rateCard(sentenceId, prev, grade, now);
  const day = dayKey(now);
  const stats: SrsStats = {
    reviews: s.stats.reviews + 1,
    again: s.stats.again + (grade === 1 ? 1 : 0),
    timeMs: s.stats.timeMs + Math.max(0, timeMs),
    daily: trimDaily({ ...s.stats.daily, [day]: (s.stats.daily[day] ?? 0) + 1 }),
    byState: { 1: 0, 2: 0, 3: 0 },
  };
  const cards = { ...s.cards, [sentenceId]: card };
  stats.byState = countByState(cards);
  setUndoMark({ sentenceId, prev, stats: s.stats });
  commit({ ...s, ready: true, cards, stats });
  return card;
}

/** Restore the card and stats from before the most recent rating. */
export function undoLastReview(): boolean {
  const mark = takeUndoMark();
  if (!mark) return false;
  const s = getSnapshot();
  const cards = { ...s.cards };
  if (mark.prev) cards[mark.sentenceId] = mark.prev;
  else delete cards[mark.sentenceId];
  commit({ ...s, ready: true, cards, stats: { ...mark.stats, byState: countByState(cards) } });
  return true;
}

export function updateSettings(patch: Partial<SrsSettings>): void {
  const s = getSnapshot();
  commit({ ...s, ready: true, settings: { ...s.settings, ...patch } });
}

/** Forget every card and all counters; settings are kept. */
export function resetAll(): void {
  const s = getSnapshot();
  setUndoMark(null);
  commit({ ...s, ready: true, cards: {}, stats: emptyStats() });
}
