"use client";

// 听音辨义: audio only, nothing of the English on screen. Recall the meaning,
// reveal the English and the Chinese, then rate. Without audio the Chinese is
// shown and the English is recalled instead; reveal and rating are the same.

import { useEffect, useMemo } from "react";
import AudioButtons from "@/components/audio/AudioButtons";
import { useAudio } from "@/hooks/useAudio";
import { useNow } from "@/hooks/useNow";
import { onActivatable, useKeys } from "@/hooks/useKeys";
import { useSentenceVoices } from "@/hooks/useSentenceVoices";
import { useSrsStore } from "@/hooks/useSrs";
import { audioUrl, pickVoice, sentenceAudioRel } from "@/lib/audio";
import { isSpace } from "@/lib/dom";
import { play } from "@/lib/player";
import { previewDue } from "@/lib/srs/engine";
import type { Grade } from "@/lib/srs/types";
import GradeRow from "./GradeRow";
import type { ItemProps } from "./PracticeSession";
import WordChips from "./WordChips";

export default function ListenItem({ id, sentence, phase, domainZh, audio, rate, reveal }: ItemProps) {
  const srs = useSrsStore();
  const now = useNow(15_000);
  const voices = useSentenceVoices(id, sentence.domain, audio.sentences[id]);
  const hasAudio = voices.length > 0;
  const { playing } = useAudio();
  const on = Boolean(playing && playing.key === id);
  const shown = phase === "result";
  const rec = srs.cards[id];
  const previews = useMemo(() => (shown ? previewDue(rec, now) : null), [shown, rec, now.getTime()]);

  const replay = () => {
    const voice = pickVoice(voices, srs.settings.voice);
    if (voice) play(id, voice, audioUrl(sentenceAudioRel(sentence.domain, voice, id)));
  };

  // A new sentence starts playing by itself: the click or key that brought it here is the user gesture.
  useEffect(() => {
    if (hasAudio) replay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, hasAudio]);

  useKeys((e) => {
    const n = Number(e.key);
    if (shown && n >= 1 && n <= 4) {
      e.preventDefault();
      rate(n as Grade);
      return;
    }
    if (onActivatable(e)) return; // a focused play / reveal button handles Space and Enter itself
    if (isSpace(e)) {
      e.preventDefault(); // no page scroll, and a focused button must not re-fire
      if (hasAudio) replay();
      else if (!shown) reveal();
      return;
    }
    if (e.key === "Enter" && !shown) {
      e.preventDefault();
      reveal();
    }
  });

  const target = { kind: "sentence" as const, id, domain: sentence.domain };
  const hint = !shown
    ? hasAudio
      ? "空格 重播 · 回车 显示英文和中文"
      : "本句没有音频：看中文回忆英文 · 空格 / 回车 显示英文"
    : `评分：1 忘了 · 2 难 · 3 一般 · 4 简单${hasAudio ? " · 空格 重播" : ""}`;

  return (
    <article className="card sentence-card practice-card" data-sid={id}>
      <div className="sc-head">
        <span className="badge lv">{sentence.level}</span>
        <span className="badge">{domainZh[sentence.domain] ?? sentence.domain}</span>
        <span className="badge">{id}</span>
        {hasAudio ? <AudioButtons target={target} voices={voices} label={id} /> : null}
      </div>

      {!shown ? (
        hasAudio ? (
          <div className="listen-stage">
            <button type="button" className={`play-big${on ? " on" : ""}`} onClick={replay} aria-label={on ? "重播" : "播放音频"}>
              <span aria-hidden>{on ? "■" : "▶"}</span>
              {on ? "播放中" : "播放"}
            </button>
            <p className="stage-prompt">听音频，回想这句话的意思</p>
          </div>
        ) : (
          <div className="listen-stage">
            <span className="badge">无音频 · 看中文回忆英文</span>
            <p className="recall-zh">{sentence.zh}</p>
          </div>
        )
      ) : (
        <>
          <p className="en-line practice-en" lang="en">
            {sentence.en}
          </p>
          <p className="zh-line practice-zh">{sentence.zh}</p>
          <WordChips words={sentence.words} />
        </>
      )}

      {shown && previews ? (
        <GradeRow previews={previews} now={now} onRate={rate} />
      ) : (
        <div className="grade-row">
          <button className="btn primary big" onClick={reveal}>
            显示英文和中文 <kbd className="kbd kbd-inverse">回车</kbd>
          </button>
        </div>
      )}

      <div className="count-hint">{hint}</div>
    </article>
  );
}
