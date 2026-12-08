"use client";

// Frame of a practice session: progress bar, the sentence on screen, and the
// single place that writes grades into the FSRS store. The item view only
// decides which grade an answer deserves.
import { useLayoutEffect, useRef } from "react";
import { useSentence, usePracticePool } from "@/hooks/useSentence";
import { srsActions } from "@/hooks/useSrs";
import type { AudioManifest } from "@/lib/audio";
import { burstCard } from "@/lib/dom";
import { domainOfId } from "@/lib/practice/api";
import type { PracticeMode } from "@/lib/practice/modes";
import type { PracticePrefs } from "@/lib/practice/prefs";
import { comesBack } from "@/lib/practice/session";
import type { PracticeSession, PracticeAction } from "@/lib/practice/session";
import { isLearning } from "@/lib/srs/engine";
import { sessionPosition } from "@/lib/srs/session";
import type { Grade } from "@/lib/srs/types";
import type { Sentence } from "@/lib/types";
import ClozeItem from "./ClozeItem";
import CollocationItem from "./CollocationItem";
import DictationItem from "./DictationItem";
import ListenItem from "./ListenItem";

export interface ItemProps {
  id: string;
  sentence: Sentence;
  /** "answer": the input is live; "result": the answer is checked and feedback is shown. */
  phase: "answer" | "result";
  /** Second appearance in this session: the answer was on screen before. */
  repeat: boolean;
  domainZh: Record<string, string>;
  audio: AudioManifest;
  prefs: PracticePrefs;
  /** A checked answer: writes the grade and moves to the result phase. */
  submit: (grade: Grade) => void;
  /** Self-rating in the result phase (listening): writes the grade and moves on. */
  rate: (grade: Grade) => void;
  /** Show the answer without grading it. */
  reveal: () => void;
  next: () => void;
  /** Drop the sentence without grading it (it turned out unusable). */
  skip: () => void;
}

export default function PracticeSessionView({
  mode,
  session,
  dispatch,
  domainZh,
  audio,
  prefs,
  onQuit,
}: {
  mode: PracticeMode;
  session: PracticeSession;
  dispatch: (a: PracticeAction) => void;
  domainZh: Record<string, string>;
  audio: AudioManifest;
  prefs: PracticePrefs;
  onQuit: () => void;
}) {
  const id = session.queue[0];
  const { status, sentence, retry } = useSentence(id);
  const shownAt = useRef(Date.now());
  useLayoutEffect(() => {
    shownAt.current = Date.now();
  }, [id]);

  // Choice variants need the domain pool for distractors: start loading it with the sentence.
  const domain = domainOfId(id);
  const needsPool = mode === "cloze" ? prefs.clozeChoice : mode === "collocation" && !prefs.collocTyped;
  usePracticePool(needsPool ? domain : undefined);

  const write = (grade: Grade) => srsActions.review(id, grade, new Date(), Math.min(Date.now() - shownAt.current, 300_000));
  const submit = (grade: Grade) => {
    if (session.phase !== "answer" || session.queue[0] !== id) return;
    write(grade);
    burstCard(0.5);
    dispatch({ type: "submit", id, grade, requeue: comesBack(grade, session.seen.includes(id)) });
  };
  const rate = (grade: Grade) => {
    if (session.phase !== "result" || session.graded || session.queue[0] !== id) return;
    const card = write(grade);
    burstCard(0.5);
    // A card still in (re)learning steps goes to the back and comes back this batch.
    dispatch({ type: "rate", id, grade, requeue: isLearning(card) });
  };
  const reveal = () => dispatch({ type: "reveal" });
  const next = () => dispatch({ type: "next" });

  const pos = sessionPosition(session);
  const pct = pos.total ? Math.round((pos.done / pos.total) * 100) : 0;
  // Right after an answer the front sentence is already in `seen`: that is not "again"
  // unless it had been seen before this answer (a failed first attempt that came back).
  const justAnswered = session.phase === "result" && session.graded && session.seen[session.seen.length - 1] === id;
  const item = sentence
    ? { id, sentence, phase: session.phase, repeat: session.seen.includes(id), domainZh, audio, prefs, submit, rate, reveal, next, skip: () => dispatch({ type: "skip" }) }
    : null;

  return (
    <div className="practice-session">
      <div className="practice-top">
        <span className="practice-progress" aria-live="polite">
          {pos.again && !justAnswered ? "再次出现" : `第 ${pos.current} / ${pos.total} 句`} · 还剩 {session.queue.length} 句
        </span>
        <span
          className="practice-meter"
          role="progressbar"
          aria-label="本组进度"
          aria-valuemin={0}
          aria-valuemax={pos.total}
          aria-valuenow={pos.done}
        >
          <i style={{ width: `${pct}%` }} />
        </span>
        <button className="btn" onClick={onQuit}>
          结束本组
        </button>
      </div>

      {item ? (
        <>
          {mode === "listen" ? <ListenItem key={id} {...item} /> : null}
          {mode === "dictation" ? <DictationItem key={id} {...item} /> : null}
          {mode === "cloze" ? <ClozeItem key={id} {...item} /> : null}
          {mode === "collocation" ? <CollocationItem key={id} {...item} /> : null}
        </>
      ) : (
        <div className="card practice-card" role="status">
          {status === "error" ? (
            <>
              这句加载失败。
              <button className="chip" onClick={retry}>
                重试
              </button>
              <button className="chip" onClick={() => dispatch({ type: "skip" })}>
                跳过这句
              </button>
            </>
          ) : (
            "正在加载…"
          )}
        </div>
      )}
    </div>
  );
}
