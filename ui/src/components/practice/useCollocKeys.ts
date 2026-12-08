"use client";

// Keyboard map of the collocation item: ←/→ and Enter / Space find the error,
// 1–4 pick an option, typing starts a typed answer, Enter / Space move on.

import type { RefObject } from "react";
import { isActivation, isPrintable, onActivatable, useKeys } from "@/hooks/useKeys";

export default function useCollocKeys({
  phase,
  found,
  typed,
  count,
  cursor,
  setCursor,
  pick,
  options,
  choose,
  input,
  next,
}: {
  phase: "answer" | "result";
  /** The error spot has been located (or is given, in the typed variant). */
  found: boolean;
  typed: boolean;
  /** Number of clickable words. */
  count: number;
  cursor: number | null;
  setCursor: (next: number | null) => void;
  pick: (index: number) => void;
  options: readonly string[];
  choose: (option: string) => void;
  input: RefObject<HTMLInputElement | null>;
  next: () => void;
}): void {
  useKeys((e) => {
    if (phase === "result") {
      if (isActivation(e) && !onActivatable(e)) {
        e.preventDefault();
        next();
      }
      return;
    }
    if (!found) {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        const step = e.key === "ArrowRight" ? 1 : -1;
        setCursor(cursor === null ? (step > 0 ? 0 : count - 1) : Math.min(count - 1, Math.max(0, cursor + step)));
        return;
      }
      if (isActivation(e)) {
        if (onActivatable(e)) return; // the focused word button selects itself
        e.preventDefault();
        if (cursor === null) setCursor(0);
        else pick(cursor);
      }
      return;
    }
    if (!typed) {
      const n = Number(e.key);
      if (n >= 1 && n <= options.length && !onActivatable(e)) {
        e.preventDefault();
        choose(options[n - 1]);
      }
      return;
    }
    if (onActivatable(e) && isActivation(e)) return;
    if (isPrintable(e) && input.current) {
      input.current.focus(); // typing starts the answer; the character follows into the field
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      input.current?.focus();
    }
  });
}
