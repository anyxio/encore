// Thin wrapper over ts-fsrs: one scheduler instance, JSON-safe card mapping,
// rating and interval preview. Pure w.r.t. storage (see store.ts/actions.ts).
import { createEmptyCard, fsrs, type Card, type CardInput, type FSRS, type IPreview } from "ts-fsrs";
import type { Grade, SrsStateKind, StoredCard } from "./types";

export { GRADES, GRADE_ZH, STATE_ZH } from "./types";

let instance: FSRS | null = null;

/** Default parameters: request_retention 0.9, learning steps 1m/10m, relearning 10m, no fuzz. */
function engine(): FSRS {
  if (!instance) instance = fsrs();
  return instance;
}

/** Stored card -> ts-fsrs input (dates revived from epoch ms). */
export function toCardInput(c: StoredCard): CardInput {
  return {
    due: new Date(c.due),
    stability: c.stability,
    difficulty: c.difficulty,
    elapsed_days: c.elapsed_days,
    scheduled_days: c.scheduled_days,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    last_review: c.last_review === null ? null : new Date(c.last_review),
    learning_steps: c.learning_steps,
  };
}

export function toStoredCard(sentenceId: string, card: Card): StoredCard {
  return {
    sentenceId,
    due: card.due.getTime(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state as SrsStateKind,
    last_review: card.last_review ? card.last_review.getTime() : null,
    learning_steps: card.learning_steps,
  };
}

/**
 * Apply a rating. A sentence without a record starts from an empty card.
 * Short-term learning steps stay enabled, so a New/Learning/Relearning card
 * rated 1-3 comes back within minutes; callers decide whether to requeue it.
 */
export function rateCard(sentenceId: string, prev: StoredCard | undefined, grade: Grade, now: Date): StoredCard {
  const input: CardInput | Card = prev ? toCardInput(prev) : createEmptyCard(now);
  return toStoredCard(sentenceId, engine().next(input, now, grade).card);
}

/** Epoch ms at which the card would be due for each of the four ratings. */
export function previewDue(prev: StoredCard | undefined, now: Date): Record<Grade, number> {
  const input: CardInput | Card = prev ? toCardInput(prev) : createEmptyCard(now);
  const preview: IPreview = engine().repeat(input, now);
  return { 1: preview[1].card.due.getTime(), 2: preview[2].card.due.getTime(), 3: preview[3].card.due.getTime(), 4: preview[4].card.due.getTime() };
}

/** True when the card is still inside (re)learning steps and should be seen again soon. */
export function isLearning(card: StoredCard): boolean {
  return card.state === 1 || card.state === 3;
}
