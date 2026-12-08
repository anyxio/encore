// Preferences of the practice modes (group size, typed vs. multiple choice).
// They live in their own localStorage key; the scheduling state under
// "en-kb:srs:v1" is untouched, so review progress survives as it is.

export const PREFS_KEY = "en-kb:practice:v1";
export const SIZES = [10, 15, 20];

export interface PracticePrefs {
  /** Sentences per session. */
  size: number;
  /** Cloze: pick one of four instead of typing. */
  clozeChoice: boolean;
  /** Collocation: type the correct form instead of clicking and choosing. */
  collocTyped: boolean;
}

export const DEFAULT_PREFS: PracticePrefs = { size: 15, clozeChoice: false, collocTyped: false };

const isRecord = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === "object";

/** Stored preferences, or the defaults when the key is missing or malformed. */
export function loadPrefs(raw: string | null): PracticePrefs {
  if (!raw) return DEFAULT_PREFS;
  try {
    const o: unknown = JSON.parse(raw);
    if (!isRecord(o)) return DEFAULT_PREFS;
    return {
      size: SIZES.includes(o.size as number) ? (o.size as number) : DEFAULT_PREFS.size,
      clozeChoice: o.clozeChoice === true,
      collocTyped: o.collocTyped === true,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function serializePrefs(p: PracticePrefs): string {
  return JSON.stringify({ size: p.size, clozeChoice: p.clozeChoice, collocTyped: p.collocTyped });
}
