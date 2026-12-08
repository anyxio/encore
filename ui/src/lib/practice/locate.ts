// Locating a phrase from the data inside its sentence (isomorphic, pure). A
// phrase is given as lemma-ish words ("fine-tune a model on data"); the sentence
// holds inflected forms, swapped determiners, placeholders and extra words. Words
// are aligned on "units": the hyphen parts of a sentence token (fine-tuned ->
// fine + tuned), so a phrase can land inside a single token (red-team).

import { alnum, lower, parts, sameWord, wordToks } from "./morph";
import type { WordTok } from "./morph";

export interface Unit {
  text: string;
  /** Index of the sentence token this hyphen part belongs to. */
  tok: number;
}

export interface Text {
  raw: string;
  toks: WordTok[];
  units: Unit[];
}

export function splitText(raw: string): Text {
  const toks = wordToks(raw);
  const units: Unit[] = [];
  toks.forEach((t, tok) => {
    for (const p of parts(t.text)) units.push({ text: p, tok });
  });
  return { raw, toks, units };
}

/** Phrase words with hyphenated compounds split, so they compare 1:1 with units. */
export function phraseWords(phrase: string): string[] {
  return wordToks(phrase).flatMap((t) => parts(t.text));
}

/** "A"/"B" slots and sb / sth / one's in the data's phrase notation. */
export function isPlaceholder(word: string): boolean {
  const w = word.trim();
  return /^[A-Z]$/.test(w) || /^(sb|sth|one|someone|somebody|something|ones)('s|’s)?$/.test(lower(w));
}

const DETERMINERS = new Set(["a", "an", "the", "my", "your", "his", "her", "its", "our", "their"]);
/** Words that cannot locate anything on their own: determiners, prepositions, auxiliaries. */
const STOP = new Set([
  ...DETERMINERS, "of", "to", "in", "on", "at", "by", "for", "with", "from", "into", "as", "be", "is", "are", "was", "were", "been",
  "being", "am", "do", "does", "did", "done", "have", "has", "had", "will", "would", "can", "could", "may", "might", "shall", "should",
]);

/** 0 = different, 1 = determiner swap, 2 = inflection of the same word, 3 = identical. */
export function unitMatch(unit: string, word: string): number {
  const a = alnum(unit);
  const w = alnum(word);
  if (!a || !w) return 0;
  if (a === w) return 3;
  if (DETERMINERS.has(a) && DETERMINERS.has(w)) return 1;
  return w.length > 2 && a.length > 2 && sameWord(a, w) ? 2 : 0;
}

/** Occurrences of a lemma phrase (single or multi-word) as token ranges [start, end]. */
export function findPhrase(text: Text, words: readonly string[]): { start: number; end: number }[] {
  const U = text.units;
  const hits: { start: number; end: number }[] = [];
  for (let u = 0; u + words.length <= U.length; u++) {
    let ok = true;
    for (let k = 0; k < words.length; k++) {
      if (unitMatch(U[u + k].text, words[k]) < 2) {
        ok = false;
        break;
      }
    }
    // The match must cover whole tokens: never half of a hyphenated compound.
    const last = u + words.length - 1;
    const cut = (u > 0 && U[u - 1].tok === U[u].tok) || (last < U.length - 1 && U[last + 1].tok === U[last].tok);
    if (ok && !cut) hits.push({ start: U[u].tok, end: U[last].tok });
  }
  return hits;
}

/** How well the rest of the phrase sits around units [u0, u1]: nearest anchors, in order. */
function contextScore(U: readonly Unit[], words: readonly string[], from: number, to: number, u0: number, u1: number, win: number): number {
  let score = 0;
  let v = u1 + 1;
  for (let k = to; k < words.length; k++) {
    if (isPlaceholder(words[k])) continue;
    const lim = Math.min(U.length, u1 + 1 + win);
    let j = v;
    while (j < lim && !unitMatch(U[j].text, words[k])) j++;
    if (j < lim) {
      score += unitMatch(U[j].text, words[k]);
      v = j + 1;
    }
  }
  v = u0 - 1;
  for (let k = from - 1; k >= 0; k--) {
    if (isPlaceholder(words[k])) continue;
    const lim = Math.max(-1, u0 - 1 - win);
    let j = v;
    while (j > lim && !unitMatch(U[j].text, words[k])) j--;
    if (j > lim) {
      score += unitMatch(U[j].text, words[k]);
      v = j - 1;
    }
  }
  return score;
}

export interface Located {
  /** Token range (inclusive) the phrase words [from, to) occupy in the sentence. */
  start: number;
  end: number;
  /** Surface text of each matched unit, one per phrase word. */
  surfaces: string[];
}

/**
 * Where the phrase words [from, to) occur in the sentence. Candidates are all
 * inflection-tolerant occurrences; the one whose surroundings best match the
 * rest of the phrase wins. Null when there is none, or when the spot is
 * ambiguous (a bare "on" with nothing else of the phrase around it).
 */
export function locateHunk(text: Text, words: readonly string[], from: number, to: number, win = 8): Located | null {
  const U = text.units;
  const len = to - from;
  const cands: number[] = [];
  for (let u = 0; u + len <= U.length; u++) {
    let ok = true;
    for (let k = 0; k < len; k++) {
      if (!unitMatch(U[u + k].text, words[from + k])) {
        ok = false;
        break;
      }
    }
    const last = u + len - 1;
    // Whole tokens only, and adjacent ones: no extra sentence words inside the span.
    const cut = (u > 0 && U[u - 1].tok === U[u].tok) || (last < U.length - 1 && U[last + 1].tok === U[last].tok);
    if (ok && !cut && U[last].tok - U[u].tok === len - 1) cands.push(u);
  }
  if (!cands.length) return null;
  const scored = cands.map((u) => ({ u, score: contextScore(U, words, from, to, u, u + len - 1, win) }));
  const top = Math.max(...scored.map((c) => c.score));
  const best = scored.find((c) => c.score === top);
  if (!best) return null;
  if (top === 0) {
    // Nothing else of the phrase around: only a unique content word is safe to use.
    if (scored.length !== 1 || words.slice(from, to).every((w) => STOP.has(alnum(w)))) return null;
  } else if (scored.filter((c) => c.score === top).length > 1) return null;
  return { start: U[best.u].tok, end: U[best.u + len - 1].tok, surfaces: words.slice(from, to).map((_, k) => U[best.u + k].text) };
}
