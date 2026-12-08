// Pure state machine for one review batch. The FSRS write itself is a side
// effect performed by the caller (srsActions.review) before dispatching "rate";
// the reducer only tracks order, counts and timing.
import type { Grade } from "./types";

/** Bookkeeping shared by every study session (review and the practice modes). */
export interface SessionCore {
  /** Remaining cards, front = the card on screen. */
  queue: string[];
  /** Cards in the batch. */
  total: number;
  /** Ids rated at least once, in first-contact order. */
  seen: string[];
  reviews: number;
  counts: Record<Grade, number>;
  startedAt: number;
  finishedAt: number | null;
}

export interface ReviewSession extends SessionCore {
  /** Whether the Chinese translation of the front card is shown. */
  revealed: boolean;
}

export type SessionAction =
  | { type: "start"; ids: string[]; at: number }
  | { type: "reveal" }
  | { type: "rate"; id: string; grade: Grade; requeue: boolean }
  | { type: "finish"; at: number }
  | { type: "reset" };

export interface SessionResult {
  /** Cards in the batch. */
  total: number;
  /** Distinct cards rated at least once (≤ total when quitting early). */
  seen: number;
  reviews: number;
  counts: Record<Grade, number>;
  /** Share of Good + Easy among all ratings; null when nothing was rated. */
  accuracy: number | null;
  elapsedMs: number;
  /** True when every card left the queue (as opposed to quitting early). */
  completed: boolean;
}

export function sessionReducer(s: ReviewSession | null, a: SessionAction): ReviewSession | null {
  switch (a.type) {
    case "start":
      return a.ids.length
        ? { queue: [...a.ids], total: a.ids.length, seen: [], reviews: 0, counts: { 1: 0, 2: 0, 3: 0, 4: 0 }, revealed: false, startedAt: a.at, finishedAt: null }
        : null;
    case "reset":
      return null;
    case "finish":
      return s ? { ...s, finishedAt: a.at } : null;
    case "reveal":
      return s ? { ...s, revealed: true } : null;
    case "rate": {
      if (!s || !s.revealed || s.queue[0] !== a.id) return s;
      // A card still in (re)learning steps goes to the back and comes back this batch.
      const rest = s.queue.slice(1);
      const queue = a.requeue ? [...rest, a.id] : rest;
      return {
        ...s,
        queue,
        seen: s.seen.includes(a.id) ? s.seen : [...s.seen, a.id],
        reviews: s.reviews + 1,
        counts: { ...s.counts, [a.grade]: s.counts[a.grade] + 1 },
        revealed: false,
      };
    }
  }
}

export function sessionResult(s: SessionCore): SessionResult {
  const correct = s.counts[3] + s.counts[4];
  return {
    total: s.total,
    seen: s.seen.length,
    reviews: s.reviews,
    counts: s.counts,
    accuracy: s.reviews ? correct / s.reviews : null,
    elapsedMs: Math.max(0, (s.finishedAt ?? Date.now()) - s.startedAt),
    completed: s.queue.length === 0,
  };
}

/** Ordinal of the front card among first contacts, e.g. "3 / 20". */
export function sessionPosition(s: Pick<SessionCore, "queue" | "seen" | "total">): { current: number; total: number; done: number; again: boolean } {
  const front = s.queue[0];
  const again = front !== undefined && s.seen.includes(front);
  return { current: Math.min(s.seen.length + (again ? 0 : 1), s.total), total: s.total, done: s.total - new Set(s.queue).size, again };
}
