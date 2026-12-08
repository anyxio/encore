// One shared <audio> element behind every play button, exposed as a tiny
// external store so buttons can highlight the clip that is playing and surface
// load failures inline. Browser-only by construction (created on first play).
import type { Voice } from "./audio";

export interface PlayKey {
  /** Sentence id, or "w:<headword>" for a word clip. */
  key: string;
  voice: Voice;
}

export interface PlayerSnapshot {
  playing: PlayKey | null;
  failed: PlayKey | null;
}

const IDLE: PlayerSnapshot = { playing: null, failed: null };
let el: HTMLAudioElement | null = null;
let snap: PlayerSnapshot = IDLE;
const listeners = new Set<() => void>();

function set(next: PlayerSnapshot): void {
  snap = next;
  for (const l of listeners) l();
}

function element(): HTMLAudioElement {
  if (el) return el;
  el = new Audio();
  el.preload = "auto";
  el.addEventListener("ended", () => set(IDLE));
  el.addEventListener("error", () => set({ playing: null, failed: snap.playing }));
  return el;
}

/** Play a clip from the start, replacing whatever is playing. */
export function play(key: string, voice: Voice, url: string): void {
  const a = element();
  const who: PlayKey = { key, voice };
  set({ playing: who, failed: null });
  a.pause();
  a.src = url;
  a.currentTime = 0;
  a.play().catch((err: unknown) => {
    // AbortError = superseded by a newer play(): not a failure.
    // NotAllowedError = the browser refused autoplay (no click yet): nothing to report.
    const name = (err as { name?: string } | null)?.name;
    if (name === "AbortError") return;
    if (name === "NotAllowedError") {
      set(IDLE);
      return;
    }
    set({ playing: null, failed: who });
  });
}

export function stop(): void {
  if (el) {
    el.pause();
    el.currentTime = 0;
  }
  set(IDLE);
}

export function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function getSnapshot(): PlayerSnapshot {
  return snap;
}

export function getServerSnapshot(): PlayerSnapshot {
  return IDLE;
}
