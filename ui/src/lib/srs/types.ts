// Shapes persisted in localStorage (key: en-kb:srs:v1). Dates are epoch ms so
// the store survives JSON round-trips; `state` and `learning_steps` mirror the
// ts-fsrs Card so a card can be fed straight back into the scheduler.
import type { Voice } from "../audio";

/** ts-fsrs State enum: 0 New, 1 Learning, 2 Review, 3 Relearning. */
export type SrsStateKind = 0 | 1 | 2 | 3;
export const STATE_ZH: Record<SrsStateKind, string> = { 0: "新卡", 1: "学习中", 2: "复习中", 3: "重学中" };

/** Rating keys: 1 Again, 2 Hard, 3 Good, 4 Easy. */
export type Grade = 1 | 2 | 3 | 4;
export const GRADES: Grade[] = [1, 2, 3, 4];
export const GRADE_ZH: Record<Grade, string> = { 1: "忘了", 2: "难", 3: "一般", 4: "简单" };

/** One sentence = one card. Words are not scheduled separately. */
export interface StoredCard {
  sentenceId: string;
  due: number;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  state: SrsStateKind;
  last_review: number | null;
  /** ts-fsrs short-term step index; without it learning steps would never graduate. */
  learning_steps: number;
}

export interface SrsStats {
  /** Total ratings ever recorded. */
  reviews: number;
  /** Total "忘了" ratings. */
  again: number;
  /** Total time spent on reviews (ms). */
  timeMs: number;
  /** Local day "YYYY-MM-DD" -> number of reviews; raw material for streaks / heatmaps. */
  daily: Record<string, number>;
  /** Card counts per state among studied cards (New = total sentences - studied). */
  byState: Record<1 | 2 | 3, number>;
}

export interface SrsSettings {
  /** Cards per review batch. */
  batchSize: number;
  /** New cards allowed per batch; null = no cap (fill the batch). */
  newPerBatch: number | null;
  /** Voice played by the space bar. */
  voice: Voice;
}

export const BATCH_SIZES = [10, 20, 30, 50, 100];
export const NEW_LIMITS = [0, 5, 10, 20];
export const DEFAULT_SETTINGS: SrsSettings = { batchSize: 20, newPerBatch: null, voice: "female" };

/** Snapshot handed to the UI. `ready` is false only during server render / hydration. */
export interface SrsState {
  ready: boolean;
  cards: Record<string, StoredCard>;
  stats: SrsStats;
  settings: SrsSettings;
  error: string | null;
}

export function emptyStats(): SrsStats {
  return { reviews: 0, again: 0, timeMs: 0, daily: {}, byState: { 1: 0, 2: 0, 3: 0 } };
}

export const EMPTY_SRS: SrsState = Object.freeze({
  ready: false,
  cards: Object.freeze({}) as Record<string, StoredCard>,
  stats: Object.freeze(emptyStats()) as SrsStats,
  settings: DEFAULT_SETTINGS,
  error: null,
});
