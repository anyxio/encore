"use client";

// Global shortcuts for the study views. Keys typed into a form control, or with
// a command modifier held, are never intercepted; the handler runs against the
// latest render without re-subscribing.
import { useEffect, useLayoutEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { hasModifier, isEditableTarget, isSpace } from "@/lib/dom";

export function useKeys(onKey: (e: KeyboardEvent) => void): void {
  const latest = useRef(onKey);
  useLayoutEffect(() => {
    latest.current = onKey;
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (hasModifier(e) || isEditableTarget(e.target) || e.isComposing || e.defaultPrevented) return;
      latest.current(e);
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
}

/** Space or Enter. */
export function isActivation(e: KeyboardEvent): boolean {
  return isSpace(e) || e.key === "Enter";
}

/**
 * True when the key would activate the focused button / link. Call preventDefault
 * for every shortcut that is handled, or the focused button fires a second time;
 * for an activation key on a button, do neither and let the browser click it.
 */
export function onActivatable(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null;
  return Boolean(el && typeof el.closest === "function" && el.closest("button, a, summary"));
}

/** A plain character the user started typing with (not a command, not a shortcut). */
export function isPrintable(e: KeyboardEvent): boolean {
  return e.key.length === 1 && !hasModifier(e);
}

/** Esc inside an answer field hands the keys back to the page, so Space can replay again. */
export function blurOnEscape(e: ReactKeyboardEvent<HTMLInputElement>): void {
  if (e.key === "Escape" && !hasModifier(e)) {
    e.preventDefault();
    e.currentTarget.blur();
  }
}
