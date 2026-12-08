"use client";

// The corrupted sentence, word by word: every word is a button until the error
// is found. The wrong stretch is only marked once it has been located — or from
// the start in the typed variant, where the question is the form, not the spot.

import type { ReactNode } from "react";
import type { CollocPuzzle } from "@/lib/practice/colloc";
import { wordToks } from "@/lib/practice/morph";

export default function CollocWords({
  sentence,
  puzzle,
  found,
  typed,
  badToks,
  cursor,
  onPick,
}: {
  sentence: string;
  puzzle: CollocPuzzle;
  found: boolean;
  typed: boolean;
  /** Token indexes that were clicked by mistake. */
  badToks: number[];
  /** Token index under the ←/→ keyboard cursor. */
  cursor: number | null;
  onPick: (index: number) => void;
}) {
  const toks = wordToks(sentence);
  const nodes: ReactNode[] = [];
  toks.forEach((t, i) => {
    nodes.push(sentence.slice(i === 0 ? 0 : toks[i - 1].end, t.start));
    const inSpan = i >= puzzle.start && i <= puzzle.end;
    const cls = ["colloc-tok", found && inSpan ? "hit" : "", badToks.includes(i) ? "miss" : "", cursor === i ? "cur" : ""]
      .filter(Boolean)
      .join(" ");
    nodes.push(
      typed || found ? (
        <span key={t.start} className={cls}>
          {t.text}
        </span>
      ) : (
        <button key={t.start} type="button" className={cls} onClick={() => onPick(i)}>
          {t.text}
          {badToks.includes(i) ? <span aria-hidden> ×</span> : null}
        </button>
      )
    );
  });
  nodes.push(sentence.slice(toks[toks.length - 1].end));
  return (
    <p className="en-line cloze-line" lang="en">
      {nodes}
    </p>
  );
}
