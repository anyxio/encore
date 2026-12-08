// State machine of a practice session (listen, dictation, cloze, collocation).
// Same counters as a review session (SessionCore), but the front item has two
// phases: "answer" (the input is live) and "result" (the answer is checked and
// the feedback is shown). The FSRS write is a side effect performed by the
// caller right before "submit" / "rate"; the reducer only tracks order, counts
// and timing.

import type { SessionCore } from "@/lib/srs/session";
import type { Grade } from "@/lib/srs/types";

export interface PracticeSession extends SessionCore {
  phase: "answer" | "result";
  /** The front item already carries a grade (self-rated modes grade in the result phase). */
  graded: boolean;
  /** The front item failed its first attempt and goes to the back of the queue on "next". */
  again: boolean;
  /** Last grade of each sentence, for the summary's "needs work" list. */
  marks: Record<string, Grade>;
}

export type PracticeAction =
  | { type: "start"; ids: string[]; at: number }
  | { type: "reset" }
  | { type: "finish"; at: number }
  | { type: "reveal" }
  | { type: "submit"; id: string; grade: Grade; requeue: boolean }
  | { type: "rate"; id: string; grade: Grade; requeue: boolean }
  | { type: "next" }
  | { type: "skip" };

function record(s: PracticeSession, id: string, grade: Grade): PracticeSession {
  return {
    ...s,
    seen: s.seen.includes(id) ? s.seen : [...s.seen, id],
    reviews: s.reviews + 1,
    counts: { ...s.counts, [grade]: s.counts[grade] + 1 },
    marks: { ...s.marks, [id]: grade },
  };
}

/** Drop the front item — or send it to the back of the queue to come back this session. */
function advance(s: PracticeSession, back: boolean): PracticeSession {
  const rest = s.queue.slice(1);
  return { ...s, queue: back ? [...rest, s.queue[0]] : rest, phase: "answer", graded: false, again: false };
}

/** A failed first attempt comes back at the end of the session; a failed repeat is left to the schedule. */
export function comesBack(grade: Grade, repeat: boolean): boolean {
  return grade === 1 && !repeat;
}

/** Grade of a check that went through `misses` wrong tries: none = Good, one = Hard, more = Again. */
export function gradeFromMisses(misses: number): Grade {
  return misses === 0 ? 3 : misses === 1 ? 2 : 1;
}

export function practiceReducer(s: PracticeSession | null, a: PracticeAction): PracticeSession | null {
  switch (a.type) {
    case "start":
      return a.ids.length
        ? {
            queue: [...a.ids],
            total: a.ids.length,
            seen: [],
            reviews: 0,
            counts: { 1: 0, 2: 0, 3: 0, 4: 0 },
            startedAt: a.at,
            finishedAt: null,
            phase: "answer",
            graded: false,
            again: false,
            marks: {},
          }
        : null;
    case "reset":
      return null;
    case "finish":
      return s ? { ...s, finishedAt: a.at } : s;
    case "reveal":
      // Show the answer without grading it (listening mode, or giving up on a typed item).
      return s && s.phase === "answer" ? { ...s, phase: "result" } : s;
    case "submit":
      if (!s || s.phase !== "answer" || s.queue[0] !== a.id) return s;
      return { ...record(s, a.id, a.grade), phase: "result", graded: true, again: a.requeue };
    case "rate":
      if (!s || s.phase !== "result" || s.graded || s.queue[0] !== a.id) return s;
      return advance(record(s, a.id, a.grade), a.requeue);
    case "next":
      return s && s.phase === "result" ? advance(s, s.again) : s;
    case "skip":
      // Unusable item (failed to load): drop it without counting.
      return s ? advance(s, false) : s;
  }
}
