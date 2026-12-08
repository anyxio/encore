// Building one collocation puzzle from a correct phrase and its ✗ form: find
// the differing stretch, locate it in the sentence, splice the wrong form in
// with the sentence's own inflection (see colloc.ts for the puzzle itself).

import { diffRuns, diffSeq } from "./diff";
import type { DiffOp } from "./diff";
import { isPlaceholder, locateHunk } from "./locate";
import type { Text } from "./locate";
import { alnum, formOf, inflectLike } from "./morph";

export interface Splice {
  /** Token range (inclusive) that carries the error. */
  start: number;
  end: number;
  /** Character offsets of that range in the sentence. */
  startCh: number;
  endCh: number;
  goodSpan: string;
  badSpan: string;
  /** The replaced words in lemma form, e.g. "catch". */
  lemmaSpan: string;
}

/** Phrase words [from, to) are replaced by the wrong words [badFrom, badTo). */
interface Hunk {
  from: number;
  to: number;
  badFrom: number;
  badTo: number;
}

const eq = (x: string, y: string) => alnum(x) === alnum(y);
const pure = (run: readonly DiffOp<string>[], type: "ins" | "del"): boolean => run.length > 0 && run.every((op) => op.type === type);

/** Candidate stretches, most faithful first: the differing run(s), then the single swapped pairs inside. */
function hunks(P: readonly string[], W: readonly string[]): Hunk[] {
  const ops = diffSeq(P, W, eq);
  const runs = diffRuns(ops);
  // Words merely added / dropped at the very ends ("to text", "in advance") are noise in the note.
  const inner = runs.filter((r, i) => !((i === 0 || i === runs.length - 1) && (pure(r, "ins") || pure(r, "del"))));
  if (!inner.length || inner.length > 2) return [];
  const posA: number[] = [];
  const posB: number[] = [];
  let a = 0;
  let b = 0;
  for (const op of ops) {
    posA.push(a);
    posB.push(b);
    if (op.a !== undefined) a++;
    if (op.b !== undefined) b++;
  }
  const bounds = (list: readonly DiffOp<string>[]): Hunk => {
    const first = ops.indexOf(list[0]);
    const last = ops.indexOf(list[list.length - 1]);
    return {
      from: posA[first],
      badFrom: posB[first],
      to: posA[last] + (ops[last].a !== undefined ? 1 : 0),
      badTo: posB[last] + (ops[last].b !== undefined ? 1 : 0),
    };
  };
  const whole = inner.map((r) => bounds(r));
  const pairs = inner.flat().filter((op) => op.type === "sub").map((op) => bounds([op]));
  return [...whole, ...pairs].filter((h) => usable(P, h, ops));
}

function usable(P: readonly string[], h: Hunk, ops: readonly DiffOp<string>[]): boolean {
  const n = h.to - h.from;
  const m = h.badTo - h.badFrom;
  if (n < 1 || m < 1 || n > 3 || m > 4) return false;
  if (P.slice(h.from, h.to).some(isPlaceholder)) return false;
  // A total rewrite with nothing in common is usually an unrelated note.
  return ops.some((op) => op.type === "same") || (P.length === 1 && m <= 3);
}

/** Capitalise a replacement the way the word it replaces is capitalised. */
function keepCase(template: string, word: string): string {
  if (!word || !template) return word;
  if (template === template.toUpperCase() && template.length <= 5) return word.toUpperCase();
  return template[0] === template[0].toUpperCase() ? word[0].toUpperCase() + word.slice(1) : word;
}

/** The wrong words put into the grammatical form of the sentence words they replace. */
function badSpanFor(C: readonly string[], W: readonly string[], surfaces: readonly string[]): string[] {
  const out = [...W];
  const first = formOf(surfaces[0], C[0]);
  const last = formOf(surfaces[C.length - 1], C[C.length - 1]);
  // A wrong word that is itself an inflection of the right one ("a spot checking")
  // is the point of the note: it is kept as written.
  const selfInflected = (w: string, c: string) => {
    const f = formOf(w, c);
    return f !== null && f !== "base";
  };
  // Inflection sits on the verb (first word of a phrasal replacement) or on the last noun.
  if (first && first !== "base" && !selfInflected(W[0], C[0])) out[0] = inflectLike(W[0], C[0], surfaces[0]) ?? W[0];
  else if (C.length > 1 && W.length === C.length && last && last !== "base" && !selfInflected(W[W.length - 1], C[C.length - 1])) out[out.length - 1] = inflectLike(W[W.length - 1], C[C.length - 1], surfaces[C.length - 1]) ?? W[W.length - 1];
  const lastOk = W.length === C.length;
  return out.map((word, k) => keepCase(k === 0 ? surfaces[0] : k === out.length - 1 && lastOk ? surfaces[surfaces.length - 1] : "x", word));
}

/** Words the note added after the swapped ones ("in math test") often just echo what follows in the sentence. */
function trimEcho(bad: readonly string[], paired: number, text: Text, endTok: number): string[] {
  const extra = bad.slice(Math.min(paired, bad.length));
  let k = 0;
  while (k < extra.length && text.toks[endTok + 1 + k] && alnum(extra[k]) === alnum(text.toks[endTok + 1 + k].text)) k++;
  return k ? bad.slice(0, bad.length - k) : [...bad];
}

export function buildPuzzle(text: Text, P: readonly string[], W: readonly string[]): Splice | null {
  // "predict ... in advance": the ellipsis hides words, so the note is about the pattern, not this sentence.
  if (!P.length || !W.length) return null;
  for (const h of hunks(P, W)) {
    const at = locateHunk(text, P, h.from, h.to);
    if (!at) continue;
    const C = P.slice(h.from, h.to);
    const bad = trimEcho(W.slice(h.badFrom, h.badTo), Math.min(C.length, h.badTo - h.badFrom), text, at.end);
    if (!bad.length) continue;
    const badSpan = badSpanFor(C, bad, at.surfaces).join(" ");
    const startCh = text.toks[at.start].start;
    const endCh = text.toks[at.end].end;
    const goodSpan = text.raw.slice(startCh, endCh);
    if (alnum(badSpan) === alnum(goodSpan)) continue;
    return { start: at.start, end: at.end, startCh, endCh, goodSpan, badSpan, lemmaSpan: C.join(" ") };
  }
  return null;
}
