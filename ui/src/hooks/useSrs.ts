"use client";

import { useSyncExternalStore } from "react";
import { recordReview, resetAll, undoLastReview, updateSettings } from "@/lib/srs/actions";
import { getServerSnapshot, getSnapshot, subscribe } from "@/lib/srs/store";

/**
 * Scheduling state from localStorage. `ready` is false during server render and
 * the hydration pass, true immediately after; `stats`/`settings` always exist.
 */
export function useSrsStore() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** Stable action bundle: review(id, grade, now, timeMs), undo(), updateSettings(), resetAll(). */
export const srsActions = {
  review: recordReview,
  undo: undoLastReview,
  updateSettings,
  resetAll,
} as const;
