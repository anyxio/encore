"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { Sentence } from "@/lib/types";
import { REGISTER_ZH } from "@/lib/types";
import type { Voice } from "@/lib/audio";
import { tokenizeSentence } from "@/lib/tokenize";
import AudioButtons from "./audio/AudioButtons";

export default function SentenceCard({
  sentence,
  selected,
  onPickWord,
  voices,
  extra,
  zhShown,
  onZhToggle,
}: {
  sentence: Sentence;
  selected?: string | null;
  onPickWord: (match: string, surface: string) => void;
  /** Voices that have audio for this sentence (from the build-time manifest). */
  voices?: Voice[];
  /** Extra badges appended to the header row (e.g. the next-review marker). */
  extra?: ReactNode;
  /** Controlled by the parent when provided; otherwise the card keeps its own state. */
  zhShown?: boolean;
  onZhToggle?: () => void;
}) {
  const [localShown, setLocalShown] = useState(false);
  const shown = zhShown ?? localShown;
  const headwords = useMemo(
    () => new Set(sentence.words.map((w) => w.w.toLowerCase())),
    [sentence]
  );
  const tokens = useMemo(() => tokenizeSentence(sentence.en, headwords), [sentence.en, headwords]);

  return (
    <article className="card sentence-card card-anim" data-sid={sentence.id}>
      <div className="sc-head">
        <span className="badge lv">{sentence.level}</span>
        <span className={`badge reg-${sentence.register}`}>{REGISTER_ZH[sentence.register]}</span>
        <span className="badge">{sentence.difficulty}</span>
        <span className="badge">{sentence.scenario}</span>
        <span className="badge">{sentence.id}</span>
        {extra}
        <AudioButtons
          target={{ kind: "sentence", id: sentence.id, domain: sentence.domain }}
          voices={voices ?? []}
          label={sentence.id}
        />
      </div>

      <p className="en-line">
        {tokens.map((t, i) =>
          t.match ? (
            <span
              key={i}
              className={`w${selected && selected === t.match ? " picked" : ""}`}
              onClick={() => onPickWord(t.match!, t.text)}
            >
              {t.text}
            </span>
          ) : (
            <span key={i}>{t.text}</span>
          )
        )}
      </p>

      <p
        className={`zh-line${shown ? "" : " zh-mask"}`}
        onClick={(e) => {
          if (!shown) {
            window.dispatchEvent(
              new CustomEvent("kb:burst", { detail: { x: e.clientX, y: e.clientY } })
            );
          }
          if (onZhToggle) onZhToggle();
          else setLocalShown((v) => !v);
        }}
        title="点击显示/隐藏中文"
      >
        {sentence.zh}
      </p>

      <div className="meta-grid">
        <div>
          <span className="k">时态</span>
          {sentence.tense.primary}
          {sentence.tense.secondary?.length ? ` + ${sentence.tense.secondary.join("、")}` : ""}
        </div>
        <div>
          <span className="k">句型</span>
          {sentence.patterns.join("、")}
        </div>
        {sentence.tense.note ? (
          <div style={{ gridColumn: "1 / -1" }}>
            <span className="k">时态注</span>
            {sentence.tense.note}
          </div>
        ) : null}
        {sentence.collocations?.length ? (
          <div style={{ gridColumn: "1 / -1" }}>
            <span className="k">搭配</span>
            {sentence.collocations.map((c) => (
              <div key={c.c}>
                <b>{c.c}</b> — {c.zh}
                {c.note ? <span className="muted">（{c.note}）</span> : null}
              </div>
            ))}
          </div>
        ) : null}
        {sentence.chunks?.length ? (
          <div style={{ gridColumn: "1 / -1" }}>
            <span className="k">语块</span>
            {sentence.chunks.map((c) => (
              <div key={c.c}>
                <b>{c.c}</b> — {c.zh}
              </div>
            ))}
          </div>
        ) : null}
        {sentence.pragmatics ? (
          <div style={{ gridColumn: "1 / -1" }}>
            <span className="k">语用</span>
            {sentence.pragmatics}
          </div>
        ) : null}
      </div>
    </article>
  );
}
