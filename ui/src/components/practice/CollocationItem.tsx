"use client";

// 搭配纠错: a ✗ form from the data is spliced into the sentence. Find the wrong
// words (click, or move with ←/→ and press Enter), then pick or type the correct
// collocation. Every miss costs one grade step; two misses reveal the spot.

import { useMemo, useRef, useState, type FormEvent } from "react";
import { blurOnEscape } from "@/hooks/useKeys";
import { usePracticePool } from "@/hooks/useSentence";
import { useSrsStore } from "@/hooks/useSrs";
import { checkCollocInput, collocOptions, pickColloc } from "@/lib/practice/colloc";
import { alnum, wordToks } from "@/lib/practice/morph";
import { hashStr } from "@/lib/practice/random";
import { gradeFromMisses } from "@/lib/practice/session";
import type { ItemProps } from "./PracticeSession";
import CollocResult from "./CollocResult";
import CollocWords from "./CollocWords";
import useCollocKeys from "./useCollocKeys";

export default function CollocationItem({ id, sentence, phase, domainZh, prefs, submit, next, skip }: ItemProps) {
  const srs = useSrsStore();
  const typed = prefs.collocTyped;
  // The ✗ notes are rotated by the reviews the sentence already has, so the next review
  // tests another one. Taken once per appearance: writing this answer bumps the count,
  // and the puzzle on screen must not change underneath its own result.
  const [reps] = useState(() => srs.cards[id]?.reps ?? 0);
  const puzzle = useMemo(() => pickColloc(sentence, reps), [sentence, reps]);
  const pool = usePracticePool(!typed && puzzle ? sentence.domain : undefined);
  const seed = hashStr(`${id}:${puzzle?.index ?? 0}`);
  const count = useMemo(() => wordToks(sentence.en).length, [sentence.en]);
  const options = useMemo(
    () => (puzzle && pool.status !== "loading" ? collocOptions(puzzle, sentence, pool.pool?.collocations ?? [], seed) : []),
    [puzzle, sentence, pool.status, pool.pool, seed]);

  const [found, setFound] = useState(typed); // the typed variant marks the spot from the start
  const [spotMiss, setSpotMiss] = useState(0); // clicks on the wrong words
  const [badToks, setBadToks] = useState<number[]>([]);
  const [fixMiss, setFixMiss] = useState(0); // wrong picks / wrong typed attempts
  const [formMiss, setFormMiss] = useState(false); // right word, wrong form
  const [tried, setTried] = useState<string[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [cursor, setCursor] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const inSpan = (i: number) => Boolean(puzzle && i >= puzzle.start && i <= puzzle.end);
  /** Lock in the answer with the misses it took: none = Good, one = Hard, more = Again. */
  const finish = (misses: number) => submit(gradeFromMisses(misses));

  const pick = (i: number) => {
    // Clicking a word that was already marked wrong costs nothing more.
    if (!puzzle || phase !== "answer" || found || badToks.includes(i)) return;
    setCursor(i);
    if (inSpan(i)) {
      setFound(true);
      return;
    }
    const misses = spotMiss + 1;
    setSpotMiss(misses);
    setBadToks((list) => (list.includes(i) ? list : [...list, i]));
    if (misses >= 2) setFound(true); // show the spot; the grade is already 忘了
  };

  const choose = (option: string) => {
    if (!puzzle || phase !== "answer" || !found || tried.includes(option)) return;
    setPicked(option);
    if (alnum(option) !== alnum(puzzle.correct)) {
      setFixMiss(fixMiss + 1);
      setTried((list) => [...list, option]);
      return;
    }
    finish(spotMiss + fixMiss);
  };

  const type = (e: FormEvent) => {
    e.preventDefault();
    if (!puzzle || phase !== "answer" || !text.trim()) return;
    const given = text.trim();
    const verdict = checkCollocInput(given, puzzle);
    input.current?.blur(); // hand the keys back: Enter / Space now mean "next"
    if (verdict === "ok" || verdict === "lemma") {
      setPicked(given);
      setFormMiss(verdict === "lemma");
      finish(fixMiss + (verdict === "lemma" ? 1 : 0));
      return;
    }
    const misses = fixMiss + 1;
    setFixMiss(misses);
    setTried((list) => [...list, given]);
    // Two wrong tries: show the answer instead of asking for a third.
    if (misses >= 2) finish(misses);
    else setText("");
  };

  useCollocKeys({ phase, found, typed, count, cursor, setCursor, pick, options, choose, input, next });

  if (!puzzle) {
    return (
      <article className="card practice-card">
        这句的搭配数据做不成纠错题。
        <button className="chip" onClick={skip}>
          跳过
        </button>
      </article>
    );
  }

  const shown = phase === "result";
  const misses = { typed, spotMiss, fixMiss, formMiss };
  const prompt = typed
    ? "划线处是被换进来的错误搭配。输入正确形式：句中的形式，或整个搭配。"
    : found
      ? "出错的词已标出。正确的搭配是？"
      : "这句话里有一处搭配被换成了错误形式。点击出错的词。";
  const hint = shown
    ? "回车 / 空格 下一句"
    : typed
      ? "直接打字开始输入 · 回车 提交 · 不分大小写和标点"
      : found
        ? "按 1–4 选择，或点击选项"
        : "点击出错的词 · ←/→ 移动 · 回车 / 空格 选中";

  return (
    <article className="card sentence-card practice-card" data-sid={id}>
      <div className="sc-head">
        <span className="badge lv">{sentence.level}</span>
        <span className="badge">{domainZh[sentence.domain] ?? sentence.domain}</span>
        <span className="badge">{id}</span>
        {typed ? <span className="badge">直接输入正确形式</span> : null}
      </div>

      {shown ? (
        <CollocResult sentence={sentence} puzzle={puzzle} grade={gradeFromMisses(spotMiss + fixMiss + (formMiss ? 1 : 0))} picked={picked} {...misses} />
      ) : (
        <>
          <CollocWords sentence={sentence.en} puzzle={puzzle} found={found} typed={typed} badToks={badToks} cursor={cursor} onPick={pick} />
          <p className="stage-prompt">{prompt}</p>
          {found && !typed ? (
            <div className="opt-row" role="group" aria-label="选出正确的搭配">
              {options.length === 0 ? <span className="muted">正在准备选项…</span> : null}
              {options.map((o, k) => (
                <button
                  key={`${o}-${k}`}
                  type="button"
                  className={`opt-btn${tried.includes(o) ? " miss" : ""}`}
                  disabled={tried.includes(o)}
                  onClick={() => choose(o)}
                >
                  <kbd className="kbd">{k + 1}</kbd>
                  <span lang="en">{o}</span>
                </button>
              ))}
            </div>
          ) : null}
          {typed ? (
            <form className="answer-form" onSubmit={type}>
              <input
                ref={input}
                className="answer-input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={blurOnEscape}
                placeholder="输入正确的搭配"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                lang="en"
                aria-label="纠错输入"
              />
              <button className="btn primary" type="submit" disabled={!text.trim()}>
                提交 <kbd className="kbd kbd-inverse">回车</kbd>
              </button>
            </form>
          ) : null}
        </>
      )}

      {shown ? (
        <div className="grade-row">
          <button className="btn primary big" onClick={next}>
            下一句 <kbd className="kbd kbd-inverse">回车</kbd>
          </button>
        </div>
      ) : null}

      <div className="count-hint">{hint}</div>
    </article>
  );
}
