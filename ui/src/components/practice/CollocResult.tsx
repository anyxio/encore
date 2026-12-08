"use client";

// What a collocation puzzle shows once it is answered: the sentence as it
// should read, the ✗ form against the right one, the note's explanation, and
// every collocation of the sentence together with its counter-example.

import { corrupted } from "@/lib/practice/colloc";
import type { CollocPuzzle } from "@/lib/practice/colloc";
import { alnum } from "@/lib/practice/morph";
import { GRADE_ZH } from "@/lib/srs/types";
import type { Grade } from "@/lib/srs/types";
import type { Sentence } from "@/lib/types";

/** How the answer went, in words: the spot, the fix, or the form of the word. */
export function verdictText(m: { typed: boolean; spotMiss: number; fixMiss: number; formMiss: boolean }, goodSpan: string): string {
  if (m.formMiss) return `词对了，但句中要用 “${goodSpan}” 的形式。`;
  if (m.spotMiss + m.fixMiss === 0) return "一次就找对并改对了。";
  // The typed variant gives the spot, so only the typed form can go wrong there.
  if (m.typed) return m.fixMiss >= 2 ? "两次都没输对，已显示正确搭配。" : "第一次输错，第二次才对。";
  if (m.spotMiss >= 2) return "没找到出错的位置（已用红色标出）。";
  if (m.spotMiss === 1) return m.fixMiss > 0 ? "位置没一次找对，改法也选错过。" : "位置没一次找对。";
  return `位置找对了，但选错了 ${m.fixMiss} 次。`;
}

export default function CollocResult({
  sentence,
  puzzle,
  grade,
  picked,
  ...misses
}: {
  sentence: Sentence;
  puzzle: CollocPuzzle;
  grade: Grade;
  /** What the user last chose or typed. */
  picked: string | null;
  typed: boolean;
  spotMiss: number;
  fixMiss: number;
  formMiss: boolean;
}) {
  const parts = corrupted(puzzle, sentence.en);
  const tone = grade >= 3 ? "st-good" : grade === 2 ? "st-warn" : "st-crit";
  return (
    <div className="item-result" role="status">
      <p className={`verdict ${tone}`}>
        <i className="dot" aria-hidden />
        {verdictText(misses, puzzle.goodSpan)}
        <span className="verdict-grade">评分 {GRADE_ZH[grade]}</span>
      </p>
      <p className="en-line practice-en" lang="en">
        {parts.before}
        <mark className="hit">{puzzle.goodSpan}</mark>
        {parts.after}
      </p>
      <p className="fix-line">
        <span className="st-crit">
          <b lang="en">✗ {puzzle.badSpan}</b>
        </span>
        <span aria-hidden> → </span>
        <span className="st-good">
          <b lang="en">✓ {puzzle.goodSpan}</b>
        </span>
      </p>
      <p className="fix-line">
        <b lang="en">{puzzle.correct}</b> — {puzzle.zh}
        {picked && alnum(picked) !== alnum(puzzle.correct) ? <span className="muted">（你的答案：{picked}）</span> : null}
        {puzzle.why ? <span className="muted">（{puzzle.why}）</span> : null}
      </p>
      <p className="zh-line practice-zh">{sentence.zh}</p>
      <div className="colloc-list">
        <h4 className="sec-title">本句搭配</h4>
        {(sentence.collocations ?? []).map((c, i) => (
          <div key={i} className={`colloc-row${i === puzzle.index ? " on" : ""}`}>
            <b lang="en">{c.c}</b> — {c.zh}
            {c.note ? <span className="colloc-note">{c.note}</span> : null}
          </div>
        ))}
      </div>
    </div>
  );
}
