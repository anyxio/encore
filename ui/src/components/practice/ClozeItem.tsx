"use client";

// 挖空填空: one teaching word is blanked. Typed: the word in its sentence form
// ("fine-tuned"); the bare lemma counts as the right word in the wrong form.
// Four-choice: every option is inflected like the answer, so the endings give
// nothing away. Either way the complete sentence and the word card follow.

import { useMemo, useRef, useState, type FormEvent } from "react";
import WordCard from "@/components/WordCard";
import { blurOnEscape, isActivation, isPrintable, onActivatable, useKeys } from "@/hooks/useKeys";
import { usePracticePool } from "@/hooks/useSentence";
import { wordVoices } from "@/lib/audio";
import { blanked, checkCloze, clozeOptions, highlighted, pickCloze } from "@/lib/practice/cloze";
import { alnum } from "@/lib/practice/morph";
import { hashStr } from "@/lib/practice/random";
import { GRADE_ZH } from "@/lib/srs/types";
import type { WordEntry } from "@/lib/types";
import type { ItemProps } from "./PracticeSession";

type Verdict = "ok" | "lemma" | "wrong";

export default function ClozeItem({ id, sentence, phase, domainZh, audio, prefs, submit, next, skip }: ItemProps) {
  const choice = prefs.clozeChoice;
  const seed = hashStr(id);
  // The blank is stable for a sentence (same seed every time the sentence comes back).
  const item = useMemo(() => pickCloze(sentence, seed), [sentence, seed]);
  const pool = usePracticePool(choice && item ? sentence.domain : undefined);
  const [text, setText] = useState("");
  const [outcome, setOutcome] = useState<{ verdict: Verdict; answer: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const options = useMemo(
    () => (item && pool.status !== "loading" ? clozeOptions(item, sentence, pool.pool?.words ?? [], seed) : []),
    [item, sentence, pool.status, pool.pool, seed]
  );

  const answer = (verdict: Verdict, given: string) => {
    setOutcome({ verdict, answer: given });
    submit(verdict === "ok" ? 3 : verdict === "lemma" ? 2 : 1);
  };

  const check = (e: FormEvent) => {
    e.preventDefault();
    if (!item || phase !== "answer" || !text.trim()) return;
    input.current?.blur(); // hand the keys back: Enter / Space now mean "next"
    answer(checkCloze(text, item), text.trim());
  };

  const choose = (option: string) => {
    if (!item || phase !== "answer") return;
    answer(alnum(option) === alnum(item.surface) ? "ok" : "wrong", option);
  };

  useKeys((e) => {
    if (phase === "result") {
      if (isActivation(e) && !onActivatable(e)) {
        e.preventDefault();
        next();
      }
      return;
    }
    const n = Number(e.key);
    if (choice) {
      if (n >= 1 && n <= options.length && !onActivatable(e)) {
        e.preventDefault();
        choose(options[n - 1]);
      }
      return;
    }
    if (onActivatable(e) && isActivation(e)) return; // the focused submit button submits itself
    if (isPrintable(e) && input.current) {
      input.current.focus(); // typing starts the answer; the character follows into the field
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      input.current?.focus();
    }
  });

  if (!item) {
    return (
      <article className="card practice-card">
        这句没有可以挖空的词。
        <button className="chip" onClick={skip}>
          跳过
        </button>
      </article>
    );
  }

  const parts = blanked(item, sentence.en);
  const full = highlighted(item, sentence.en);
  const entry: WordEntry = { ...item.word, domains: [sentence.domain], sentenceIds: [id] };
  const shown = phase === "result";
  const message =
    outcome?.verdict === "ok"
      ? "答对了。"
      : outcome?.verdict === "lemma"
        ? `词对了，但这里要用 “${item.surface}” 的形式。`
        : `不对，答案是 “${item.surface}”。`;

  return (
    <article className="card sentence-card practice-card" data-sid={id}>
      <div className="sc-head">
        <span className="badge lv">{sentence.level}</span>
        <span className="badge">{domainZh[sentence.domain] ?? sentence.domain}</span>
        <span className="badge">{id}</span>
      </div>

      {!shown ? (
        <>
          <p className="en-line cloze-line" lang="en">
            {parts.before}
            <mark className="blank">{parts.blank}</mark>
            {parts.after}
          </p>
          <p className="zh-line practice-zh">{sentence.zh}</p>
          <p className="cloze-hint">
            提示：<span className="badge">{item.word.pos ?? "词"}</span>
            <span>{item.word.zh}</span>
            {item.word.level ? <span className="badge lv">{item.word.level}</span> : null}
          </p>

          {choice ? (
            <div className="opt-row" role="group" aria-label="选项">
              {options.length === 0 ? <span className="muted">正在准备选项…</span> : null}
              {options.map((o, k) => (
                <button key={`${o}-${k}`} type="button" className="opt-btn" onClick={() => choose(o)}>
                  <kbd className="kbd">{k + 1}</kbd>
                  <span lang="en">{o}</span>
                </button>
              ))}
            </div>
          ) : (
            <form className="answer-form" onSubmit={check}>
              <input
                ref={input}
                className="answer-input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={blurOnEscape}
                placeholder="输入空格处的词"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                lang="en"
                aria-label="填空输入"
              />
              <button className="btn primary" type="submit" disabled={!text.trim()}>
                提交 <kbd className="kbd kbd-inverse">回车</kbd>
              </button>
            </form>
          )}
        </>
      ) : (
        <div className="item-result" role="status">
          <p className={`verdict ${outcome?.verdict === "ok" ? "st-good" : "st-crit"}`}>
            <i className="dot" aria-hidden />
            {message}
            <span className="verdict-grade">评分 {GRADE_ZH[outcome?.verdict === "ok" ? 3 : outcome?.verdict === "lemma" ? 2 : 1]}</span>
          </p>
          <p className="en-line practice-en" lang="en">
            {full.before}
            <mark className="hit">{full.word}</mark>
            {full.after}
          </p>
          <p className="zh-line practice-zh">{sentence.zh}</p>
          <div className="cloze-word">
            <WordCard entry={entry} domainZh={domainZh} voices={wordVoices(audio, entry.w)} />
          </div>
        </div>
      )}

      {shown ? (
        <div className="grade-row">
          <button className="btn primary big" onClick={next}>
            下一句 <kbd className="kbd kbd-inverse">回车</kbd>
          </button>
        </div>
      ) : null}

      <div className="count-hint">
        {shown ? "回车 / 空格 下一句" : choice ? "按 1–4 选择，或点击选项" : "直接打字开始输入 · 回车 提交 · 不分大小写和连字符"}
      </div>
    </article>
  );
}
