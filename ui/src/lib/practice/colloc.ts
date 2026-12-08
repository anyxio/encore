// Collocation correction puzzles (isomorphic, pure). A collocation note that
// starts with ✗ holds a wrong form; the puzzle splices that wrong form into the
// sentence where the correct one stands ("regressions are caught" -> "are found
// out"), keeping the inflection of the sentence. Notes that cannot be mapped
// onto the sentence are skipped, not forced.

import type { Sentence } from "@/lib/types";
import { buildPuzzle } from "./collocBuild";
import { isPlaceholder, phraseWords, splitText } from "./locate";
import { alnum } from "./morph";
import { shuffle } from "./random";

export interface CollocPuzzle {
  /** Index into sentence.collocations. */
  index: number;
  /** The correct collocation as written in the data. */
  correct: string;
  /** The ✗ form as written in the note. */
  wrong: string;
  /** Explanation given in the note ("" when there is none). */
  why: string;
  zh: string;
  /** Token range (inclusive) of the sentence that carries the error. */
  start: number;
  end: number;
  /** Character offsets of that range in sentence.en. */
  startCh: number;
  endCh: number;
  /** The sentence text of that range before and after the splice. */
  goodSpan: string;
  badSpan: string;
  /** The replaced words in lemma form, e.g. "catch". */
  lemmaSpan: string;
}

/** "✗ find out a regression（工程惯用 catch）" -> wrong form + explanation. */
export function parseNote(note: string): { wrong: string; why: string } | null {
  const trimmed = note.trim();
  const body = trimmed.replace(/^✗\s*[.:：]?\s*/, "");
  if (!body || body === trimmed) return null;
  const why = (body.match(/[（(][^（）()]*[）)]/g) ?? []).map((p) => p.slice(1, -1).trim()).filter(Boolean).join("；");
  const bare = body.replace(/[（(][^（）()]*[）)]/g, " ");
  const wrong = bare.split(/\s*(?:→|->|，|,|；|;)\s*/)[0].replace(/[?.!]+$/, "").trim();
  if (!wrong || /[✓✔√]/.test(wrong)) return null;
  return { wrong, why };
}

/** "hit/reach an impasse", "loss descends / lowers" -> the alternatives it lists. */
function alternatives(s: string): string[] {
  const list = s.split(/\s*\/\s*/).map((p) => p.trim()).filter(Boolean);
  return list.length > 1 ? list : [s];
}

let cache: { by: Sentence; puzzles: CollocPuzzle[] } | null = null;

/** Every ✗ note of the sentence that can be turned into a puzzle. */
export function collocPuzzles(s: Sentence): CollocPuzzle[] {
  if (cache?.by === s) return cache.puzzles;
  const text = splitText(s.en);
  const puzzles: CollocPuzzle[] = [];
  for (let i = 0; i < (s.collocations?.length ?? 0); i++) {
    const entry = s.collocations?.[i];
    const parsed = entry?.note ? parseNote(entry.note) : null;
    // "predict ... in advance": an ellipsis describes a pattern, not a form that fits this sentence.
    if (!entry || !parsed || /\.\.\.|…/.test(entry.c) || /\.\.\.|…/.test(parsed.wrong)) continue;
    loop: for (const c of alternatives(entry.c)) {
      for (const wrong of alternatives(parsed.wrong)) {
        const p = buildPuzzle(text, phraseWords(c), phraseWords(wrong));
        if (p) {
          puzzles.push({ index: i, correct: entry.c, wrong: parsed.wrong, why: parsed.why, zh: entry.zh, ...p });
          break loop;
        }
      }
    }
  }
  cache = { by: s, puzzles };
  return puzzles;
}

/** The n-th usable puzzle of a sentence (rotate n to test another one next time). */
export function pickColloc(s: Sentence, n: number): CollocPuzzle | null {
  const list = collocPuzzles(s);
  return list.length ? list[((n % list.length) + list.length) % list.length] : null;
}

const STOP = new Set(["a", "an", "the", "of", "to", "in", "on", "at", "by", "for", "with", "from", "into", "and", "or"]);

function contentWords(phrase: string): Set<string> {
  return new Set(phraseWords(phrase).map(alnum).filter((w) => w.length > 2 && !STOP.has(w)));
}

/** Two phrases with the same content words, or one contained in the other, read as one option. */
function near(taken: string, words: Set<string>): boolean {
  if (!words.size) return false;
  const own = contentWords(taken);
  if (!own.size) return false;
  return [...own].every((w) => words.has(w)) || [...words].every((w) => own.has(w));
}

/** Up to four candidate collocations: the right one, the ✗ form, unrelated distractors. */
export function collocOptions(p: CollocPuzzle, s: Sentence, pool: readonly string[], seed: number): string[] {
  const out = [p.correct, p.wrong];
  const seen = new Set(out.map(alnum));
  const key = contentWords(p.correct);
  const add = (cands: readonly string[]) => {
    for (const c of shuffle(cands, seed)) {
      const k = alnum(c);
      const words = contentWords(c);
      // Distractors read as ordinary phrases: no sb / sth / A / B slots, nothing from this
      // phrase, and not a rewording of an option already taken ("make up a story out").
      const twin = [...words].some((w) => key.has(w)) || out.some((o) => near(o, words));
      if (!k || seen.has(k) || twin || phraseWords(c).some(isPlaceholder)) continue;
      seen.add(k);
      out.push(c);
      if (out.length === 4) return true;
    }
    return false;
  };
  // Prefer phrases from the same sentence (same topic), then any phrase of the domain.
  const local = (s.collocations ?? []).filter((_, i) => i !== p.index).flatMap((c) => [c.c, c.note ? (parseNote(c.note)?.wrong ?? "") : ""]);
  if (!add(local)) add(pool);
  return shuffle(out, seed + 1);
}

/** Typed answer: the sentence form or the whole collocation; the bare lemma = right word, wrong form. */
export function checkCollocInput(input: string, p: CollocPuzzle): "ok" | "lemma" | "wrong" {
  const a = alnum(input);
  if (a && (a === alnum(p.goodSpan) || a === alnum(p.correct))) return "ok";
  if (a && a === alnum(p.lemmaSpan) && alnum(p.lemmaSpan) !== alnum(p.goodSpan)) return "lemma";
  return "wrong";
}

/** The corrupted sentence in three parts, so the UI can mark the spliced stretch. */
export function corrupted(p: CollocPuzzle, raw: string): { before: string; bad: string; after: string } {
  return { before: raw.slice(0, p.startCh), bad: p.badSpan, after: raw.slice(p.endCh) };
}
