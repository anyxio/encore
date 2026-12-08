"use client";

// 听写: type the whole sentence from the audio (from the Chinese when the
// sentence has no audio). The answer is diffed word by word and its accuracy
// maps onto the FSRS ratings.

import { useEffect, useRef, useState, type FormEvent } from "react";
import AudioButtons from "@/components/audio/AudioButtons";
import { useAudio } from "@/hooks/useAudio";
import { blurOnEscape, isActivation, isPrintable, onActivatable, useKeys } from "@/hooks/useKeys";
import { useSentenceVoices } from "@/hooks/useSentenceVoices";
import { useSrsStore } from "@/hooks/useSrs";
import { audioUrl, pickVoice, sentenceAudioRel } from "@/lib/audio";
import { isSpace } from "@/lib/dom";
import { scoreDictation } from "@/lib/practice/dictation";
import type { DictationResult, Piece } from "@/lib/practice/dictation";
import { play } from "@/lib/player";
import { GRADE_ZH } from "@/lib/srs/types";
import type { ItemProps } from "./PracticeSession";
import WordChips from "./WordChips";

/** One word of the annotated sentence: plain, or marked as wrong / missing / extra. */
function Marked({ p }: { p: Piece }) {
  if (p.kind === "gap") return <>{p.text}</>;
  if (p.kind === "ok") return <span className="tok-ok">{p.text}</span>;
  if (p.kind === "sub")
    return (
      <span className="tok-sub">
        <del>{p.alt}</del> {p.text}
      </span>
    );
  if (p.kind === "miss") return <span className="tok-miss">{p.text}</span>;
  return (
    <span className="tok-extra">
      <del>{p.text}</del>
    </span>
  );
}

export default function DictationItem({ id, sentence, phase, repeat, domainZh, audio, submit, next }: ItemProps) {
  const srs = useSrsStore();
  const voices = useSentenceVoices(id, sentence.domain, audio.sentences[id]);
  const hasAudio = voices.length > 0;
  const { playing } = useAudio();
  const on = Boolean(playing && playing.key === id);
  const [text, setText] = useState("");
  const [result, setResult] = useState<DictationResult | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const replay = () => {
    const voice = pickVoice(voices, srs.settings.voice);
    if (voice) play(id, voice, audioUrl(sentenceAudioRel(sentence.domain, voice, id)));
  };

  // A new sentence starts playing by itself: the key or click that brought it here is the user gesture.
  useEffect(() => {
    if (hasAudio) replay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, hasAudio]);

  const check = (e: FormEvent) => {
    e.preventDefault();
    if (phase !== "answer" || !text.trim()) return;
    const r = scoreDictation(sentence.en, text, repeat);
    setResult(r);
    input.current?.blur(); // hand the keys back: Enter / Space now mean "next"
    submit(r.grade);
  };

  useKeys((e) => {
    if (phase === "result") {
      if (isActivation(e) && !onActivatable(e)) {
        e.preventDefault();
        next();
      }
      return;
    }
    if (isSpace(e) && hasAudio && !onActivatable(e)) {
      e.preventDefault(); // no page scroll, and a focused button must not re-fire
      replay();
      return;
    }
    if (onActivatable(e) && isActivation(e)) return; // the focused play / submit button clicks itself
    if (isPrintable(e) && input.current) {
      input.current.focus(); // typing starts the answer; the character follows into the field
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      input.current?.focus();
    }
  });

  const pct = result ? Math.round(result.accuracy * 100) : 0;
  const hint =
    phase === "result"
      ? "回车 / 空格 下一句 · 删除线 = 你写错或多写的词 · 下划线 = 应写的词（虚线 = 漏写）"
      : `直接打字开始输入 · 回车 提交${hasAudio ? " · 空格 重播 · Esc 离开输入框" : ""}`;

  return (
    <article className="card sentence-card practice-card" data-sid={id}>
      <div className="sc-head">
        <span className="badge lv">{sentence.level}</span>
        <span className="badge">{domainZh[sentence.domain] ?? sentence.domain}</span>
        <span className="badge">{id}</span>
        {hasAudio ? <AudioButtons target={{ kind: "sentence", id, domain: sentence.domain }} voices={voices} label={id} /> : null}
      </div>

      {hasAudio ? (
        <div className="listen-stage">
          <button type="button" className={`play-big${on ? " on" : ""}`} onClick={replay} aria-label={on ? "重播" : "播放音频"}>
            <span aria-hidden>{on ? "■" : "▶"}</span>
            {on ? "播放中" : "播放"}
          </button>
          <p className="stage-prompt">{phase === "answer" ? "听音频，写下整句" : "你的输入已逐词比对"}</p>
        </div>
      ) : (
        <div className="listen-stage">
          <span className="badge">无音频 · 按中文提示写出英文</span>
          <p className="recall-zh">{sentence.zh}</p>
        </div>
      )}

      {phase === "answer" ? (
        <form className="answer-form" onSubmit={check}>
          <input
            ref={input}
            className="answer-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={blurOnEscape}
            placeholder="输入听到的完整句子"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            lang="en"
            aria-label="听写输入"
          />
          <button className="btn primary" type="submit" disabled={!text.trim()}>
            提交 <kbd className="kbd kbd-inverse">回车</kbd>
          </button>
        </form>
      ) : result ? (
        <div className="item-result" role="status">
          <p className="verdict">
            正确率 <b>{pct}%</b> · 评分 {GRADE_ZH[result.grade]}
            <span className="dict-stats">
              对 {result.matched} · 错词 {result.wrong} · 漏词 {result.missing} · 多词 {result.extra}
            </span>
          </p>
          <p className="en-line diff-line" lang="en">
            {result.pieces.map((p, i) => (
              <Marked key={i} p={p} />
            ))}
          </p>
          <p className="zh-line practice-zh">{sentence.zh}</p>
          <WordChips words={sentence.words} />
        </div>
      ) : null}

      {phase === "result" ? (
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
