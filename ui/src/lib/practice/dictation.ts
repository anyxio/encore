// Dictation scoring (isomorphic, pure): a word diff between the sentence and
// what the user typed, blind to case and punctuation; accuracy maps onto the
// four FSRS ratings.

import type { Grade } from "@/lib/srs/types";
import { diffSeq } from "./diff";
import type { DiffOp } from "./diff";
import { alnum, wordToks } from "./morph";
import type { WordTok } from "./morph";

export interface Piece {
  /** gap = whitespace / punctuation of the sentence; ok / sub / miss = sentence words; extra = typed by the user. */
  kind: "gap" | "ok" | "sub" | "miss" | "extra";
  text: string;
  /** The user's wrong word for a substitution. */
  alt?: string;
}

export interface DictationResult {
  /** The annotated sentence in reading order, ready to render. */
  pieces: Piece[];
  total: number;
  /** Sentence words reproduced correctly. */
  matched: number;
  /** Wrong words (a sentence word replaced by another). */
  wrong: number;
  /** Sentence words left out. */
  missing: number;
  /** Words typed that are not in the sentence. */
  extra: number;
  /** 0..1 — matched over the longer of the two token counts. */
  accuracy: number;
  grade: Grade;
}

const same = (x: WordTok, y: WordTok) => alnum(x.text) === alnum(y.text);

/** Accuracy -> rating. A perfect repeat is Good, not Easy: the answer was on screen a moment ago. */
export function gradeFromAccuracy(accuracy: number, repeat: boolean): Grade {
  if (accuracy >= 0.999) return repeat ? 3 : 4;
  if (accuracy >= 0.8) return 3;
  if (accuracy >= 0.5) return 2;
  return 1;
}

export function scoreDictation(sentence: string, typed: string, repeat = false): DictationResult {
  const a = wordToks(sentence);
  const b = wordToks(typed);
  const pieces: Piece[] = [];
  let cursor = 0;
  let matched = 0;
  let wrong = 0;
  let missing = 0;
  let extra = 0;

  const emit = (t: WordTok, kind: Piece["kind"], alt?: string) => {
    pieces.push({ kind: "gap", text: sentence.slice(cursor, t.start) }, { kind, text: t.text, alt });
    cursor = t.end;
  };

  /** One differing stretch: swapped words are shown in place, extras around them. */
  const flush = (run: DiffOp<WordTok>[]) => {
    const left = (run.map((op) => op.a).filter(Boolean) as WordTok[]).sort((x, y) => x.start - y.start);
    const right = run.map((op) => op.b).filter(Boolean) as WordTok[];
    const joined = (list: WordTok[]) => list.map((t) => alnum(t.text)).join("");
    // "fine tuned" for "fine-tuned", "a lot" for "alot": same letters, another token split.
    if (left.length && joined(left) === joined(right)) {
      for (const t of left) emit(t, "ok");
      matched += left.length;
      return;
    }
    const pairs = Math.min(left.length, right.length);
    const lead = Math.max(0, right.length - left.length);
    for (let k = 0; k < lead; k++) pieces.push({ kind: "extra", text: right[k].text });
    for (let k = 0; k < pairs; k++) emit(left[k], "sub", right[lead + k].text);
    for (let k = pairs; k < left.length; k++) emit(left[k], "miss");
    wrong += pairs;
    missing += Math.max(0, left.length - right.length);
    extra += Math.max(0, right.length - left.length);
  };

  let run: DiffOp<WordTok>[] = [];
  for (const op of diffSeq(a, b, same)) {
    if (op.type === "same") {
      if (run.length) flush(run);
      run = [];
      emit(op.a as WordTok, "ok");
      matched++;
    } else run.push(op);
  }
  if (run.length) flush(run);
  pieces.push({ kind: "gap", text: sentence.slice(cursor) });
  const accuracy = a.length ? matched / Math.max(a.length, b.length) : 1;
  return { pieces, total: a.length, matched, wrong, missing, extra, accuracy, grade: gradeFromAccuracy(accuracy, repeat) };
}
