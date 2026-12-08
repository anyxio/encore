// Cloze items (isomorphic, pure): choose the teaching word to blank, render the
// blanked sentence, check the typed answer, and build four-choice options whose
// distractors are other teaching words of the same domain and level.

import type { Sentence, SentenceWord } from "@/lib/types";
import { findPhrase, phraseWords, splitText } from "./locate";
import { alnum, formOf, inflect } from "./morph";
import { shuffle } from "./random";

export interface ClozeItem {
  /** Index into sentence.words. */
  index: number;
  word: SentenceWord;
  /** Token range (inclusive) the word occupies and its character offsets. */
  start: number;
  end: number;
  startCh: number;
  endCh: number;
  /** The word as it stands in the sentence, inflected: "fine-tuned". */
  surface: string;
}

/** One teaching word of a domain, as listed by GET /api/practice/pool. */
export interface PoolWord {
  w: string;
  pos?: string;
  level?: string;
}

/** Parts of speech that make a fair blank (phrasal verbs and set phrases included). */
const EXCLUDED = new Set(["pron.", "det.", "conj.", "interj.", "int.", "abbr.", "prep.", "num.", "ord."]);
const LEVEL_RANK: Record<string, number> = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };

function blankable(pos?: string): boolean {
  return (pos ?? "")
    .split("/")
    .map((p) => p.trim())
    .some((p) => p && !EXCLUDED.has(p));
}

/** The teaching words of the sentence that occur exactly once, so the blank has one answer. */
export function clozeItems(s: Sentence): ClozeItem[] {
  const text = splitText(s.en);
  const items: ClozeItem[] = [];
  s.words.forEach((word, index) => {
    if (!word.w || !blankable(word.pos)) return;
    const hits = findPhrase(text, phraseWords(word.w));
    if (hits.length !== 1) return;
    const { start, end } = hits[0];
    const startCh = text.toks[start].start;
    const endCh = text.toks[end].end;
    items.push({ index, word, start, end, startCh, endCh, surface: text.raw.slice(startCh, endCh) });
  });
  return items;
}

/** The word to blank: the hint gives its meaning, so one whose meaning spells it out is a fallback. */
export function pickCloze(s: Sentence, seed: number): ClozeItem | null {
  const rank = (w: SentenceWord) => LEVEL_RANK[w.level ?? s.level] ?? 0;
  const leaks = (it: ClozeItem) => alnum(it.word.zh).includes(alnum(it.word.w));
  return (
    shuffle(clozeItems(s), seed).sort((a, b) => Number(leaks(a)) - Number(leaks(b)) || rank(b.word) - rank(a.word))[0] ?? null
  );
}

/** The sentence in three parts around the blank; one underscore per letter, hyphens kept. */
export function blanked(it: ClozeItem, raw: string): { before: string; blank: string; after: string } {
  const blank = it.surface.replace(/[\p{L}\p{N}]/gu, "_");
  return { before: raw.slice(0, it.startCh), blank, after: raw.slice(it.endCh) };
}

/** Typed answer: the sentence form is right; the bare lemma is the right word in the wrong form. */
export function checkCloze(input: string, it: ClozeItem): "ok" | "lemma" | "wrong" {
  const a = alnum(input);
  if (!a) return "wrong";
  if (a === alnum(it.surface)) return "ok";
  if (a === alnum(it.word.w) && alnum(it.word.w) !== alnum(it.surface)) return "lemma";
  return "wrong";
}

/** A word in the same grammatical form as the answer ("study" + ed -> "studied", "lock in" -> "locked in"). */
function shaped(word: string, form: string): string {
  return form === "base" ? word : word.replace(/^[\p{L}\p{N}]+/u, (head) => inflect(head, form as never));
}

/** Up to four options in the answer's own form, so the endings give nothing away. */
export function clozeOptions(it: ClozeItem, s: Sentence, pool: readonly PoolWord[], seed: number): string[] {
  const level = it.word.level ?? s.level;
  const pos = (it.word.pos ?? "").split("/")[0].trim();
  const samePos = (p: PoolWord) => Boolean(pos) && (p.pos ?? "").split("/")[0].trim() === pos;
  const key = alnum(it.word.w);
  const inSentence = new Set(s.words.map((w) => alnum(w.w)));
  const taken = new Set([alnum(it.surface)]);
  const form = formOf(it.surface, it.word.w) ?? "base";
  const out = [it.surface];
  const take = (filter: (p: PoolWord) => boolean) => {
    for (const p of shuffle(pool, seed)) {
      if (out.length === 4) return;
      const lemma = alnum(p.w);
      if (!lemma || inSentence.has(lemma) || !filter(p)) continue;
      const shape = shaped(p.w, form);
      const k = alnum(shape);
      if (taken.has(k) || k.includes(key) || key.includes(k)) continue;
      taken.add(k);
      out.push(shape);
    }
  };
  take((p) => p.level === level && samePos(p));
  take((p) => p.level === level);
  take(samePos);
  take(() => true);
  return shuffle(out, seed + 1);
}

/** The complete sentence with the word marked, for the answer panel. */
export function highlighted(it: ClozeItem, raw: string): { before: string; word: string; after: string } {
  return { before: raw.slice(0, it.startCh), word: it.surface, after: raw.slice(it.endCh) };
}
