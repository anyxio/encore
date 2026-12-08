// localStorage-backed scheduling state. Framework-agnostic: React binds to it
// with useSyncExternalStore (hooks/useSrs); mutations live in actions.ts.
// One key holds cards + stats + settings, so a tab sync is a single reload.
import { DEFAULT_SETTINGS, EMPTY_SRS, emptyStats } from "./types";
import type { SrsSettings, SrsState, SrsStats, SrsStateKind, StoredCard } from "./types";

export const SRS_KEY = "en-kb:srs:v1";
/** ~2 years of per-day review counters kept in stats.daily. */
export const MAX_DAILY = 731;

/** Previous card + stats of the last rating, for a one-step undo (memory only). */
export interface UndoMark {
  sentenceId: string;
  prev: StoredCard | undefined;
  stats: SrsStats;
}

let state: SrsState = EMPTY_SRS;
let loaded = false;
let undoMark: UndoMark | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const l of listeners) l();
}

// ---- sanitize (defensive: localStorage is user-editable and can hold old shapes) ----

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function sanitizeCard(id: string, c: unknown): StoredCard | null {
  if (!c || typeof c !== "object") return null;
  const o = c as Record<string, unknown>;
  if (![0, 1, 2, 3].includes(o.state as SrsStateKind)) return null;
  if (o.last_review !== null && !isNum(o.last_review)) return null;
  if (
    !isNum(o.due) ||
    !isNum(o.stability) ||
    !isNum(o.difficulty) ||
    !isNum(o.elapsed_days) ||
    !isNum(o.scheduled_days) ||
    !isNum(o.reps) ||
    !isNum(o.lapses) ||
    !isNum(o.learning_steps)
  ) {
    return null;
  }
  return {
    sentenceId: id,
    due: o.due,
    stability: o.stability,
    difficulty: o.difficulty,
    elapsed_days: o.elapsed_days,
    scheduled_days: o.scheduled_days,
    reps: o.reps,
    lapses: o.lapses,
    state: o.state as SrsStateKind,
    last_review: o.last_review,
    learning_steps: o.learning_steps,
  };
}

export function countByState(cards: Record<string, StoredCard>): SrsStats["byState"] {
  const out = { 1: 0, 2: 0, 3: 0 };
  for (const c of Object.values(cards)) if (c.state === 1 || c.state === 2 || c.state === 3) out[c.state] += 1;
  return out;
}

function sanitizeStats(raw: unknown, cards: Record<string, StoredCard>): SrsStats {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const daily: Record<string, number> = {};
  if (o.daily && typeof o.daily === "object") {
    for (const [k, v] of Object.entries(o.daily as Record<string, unknown>)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && isNum(v) && v > 0) daily[k] = Math.floor(v);
    }
  }
  return {
    reviews: isNum(o.reviews) ? o.reviews : 0,
    again: isNum(o.again) ? o.again : 0,
    timeMs: isNum(o.timeMs) ? o.timeMs : 0,
    daily,
    byState: countByState(cards),
  };
}

function sanitizeSettings(raw: unknown): SrsSettings {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const batchSize = isNum(o.batchSize) ? Math.min(500, Math.max(1, Math.round(o.batchSize))) : DEFAULT_SETTINGS.batchSize;
  const newPerBatch = isNum(o.newPerBatch) && o.newPerBatch >= 0 ? Math.round(o.newPerBatch) : null;
  const voice = o.voice === "male" || o.voice === "female" ? o.voice : DEFAULT_SETTINGS.voice;
  return { batchSize, newPerBatch, voice };
}

// ---- load / persist ----

function fresh(): SrsState {
  return { ready: true, cards: {}, stats: emptyStats(), settings: DEFAULT_SETTINGS, error: null };
}

function load(): SrsState {
  if (typeof window === "undefined") return fresh();
  try {
    const raw = window.localStorage.getItem(SRS_KEY);
    if (!raw) return fresh();
    const parsed: unknown = JSON.parse(raw);
    const o = parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
    const cards: Record<string, StoredCard> = {};
    if (o.cards && typeof o.cards === "object") {
      for (const [id, c] of Object.entries(o.cards as Record<string, unknown>)) {
        const ok = sanitizeCard(id, c);
        if (ok) cards[id] = ok;
      }
    }
    return { ...fresh(), cards, stats: sanitizeStats(o.stats, cards), settings: sanitizeSettings(o.settings) };
  } catch {
    return { ...fresh(), error: "本地学习进度读取失败，暂时使用空进度。" };
  }
}

function persist(next: SrsState): string | null {
  if (typeof window === "undefined") return null;
  try {
    window.localStorage.setItem(SRS_KEY, JSON.stringify({ cards: next.cards, stats: next.stats, settings: next.settings }));
    return null;
  } catch {
    return "本地存储写入失败（空间已满或被禁用），本次进度只保留在内存中。";
  }
}

/** Replace the state, write it through and notify subscribers. */
export function commit(next: SrsState): void {
  const error = persist(next);
  state = error ? { ...next, error } : next;
  emit();
}

export function setUndoMark(mark: UndoMark | null): void {
  undoMark = mark;
}

export function takeUndoMark(): UndoMark | null {
  const mark = undoMark;
  undoMark = null;
  return mark;
}

// ---- external-store contract ----

function onStorage(e: StorageEvent): void {
  if (e.key !== SRS_KEY && e.key !== null) return;
  loaded = true;
  undoMark = null; // another tab changed the data: undo history is stale
  state = load();
  emit();
}

export function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  if (listeners.size === 1 && typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0 && typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

/** Client snapshot; reads localStorage lazily on first call. */
export function getSnapshot(): SrsState {
  if (!loaded) {
    loaded = true;
    state = load();
  }
  return state;
}

/** Server/prerender snapshot: scheduling lives in the browser only. */
export function getServerSnapshot(): SrsState {
  return EMPTY_SRS;
}
