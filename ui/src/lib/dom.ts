// Small client-only DOM helpers shared by the study modes.

/** True while the event comes from a form control: shortcuts must not hijack typing. */
export function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || !el.tagName) return false;
  return el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable;
}

/** Modifier-held keys (browser / OS shortcuts) are never study shortcuts. */
export function hasModifier(e: Pick<KeyboardEvent, "metaKey" | "ctrlKey" | "altKey">): boolean {
  return e.metaKey || e.ctrlKey || e.altKey;
}

export function isSpace(e: Pick<KeyboardEvent, "code" | "key">): boolean {
  return e.code === "Space" || e.key === " ";
}

/** Fire a PixiFX spark burst at viewport coordinates (a no-op when the layer is absent). */
export function burstAt(x: number, y: number): void {
  window.dispatchEvent(new CustomEvent("kb:burst", { detail: { x, y } }));
}

/** Burst over the card column (left third of the viewport). */
export function burstCard(yRatio = 0.3): void {
  burstAt(window.innerWidth * 0.35, window.innerHeight * yRatio);
}
