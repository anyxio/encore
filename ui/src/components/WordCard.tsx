"use client";

import type { Voice } from "@/lib/audio";
import type { WordEntry } from "@/lib/types";
import AudioButtons from "./audio/AudioButtons";

/** Shared word detail card: ipa / root / family / zh / sentence ids. */
export default function WordCard({
  entry,
  domainZh,
  onSentenceIdClick,
  voices,
}: {
  entry: WordEntry;
  domainZh?: Record<string, string>;
  onSentenceIdClick?: (id: string) => void;
  /** Voices with audio for this headword; omitted = no play buttons. */
  voices?: Voice[];
}) {
  return (
    <div>
      <div style={{ display: "flex", alignItems: "baseline", flexWrap: "wrap", gap: 8 }}>
        <span className="word-h">{entry.w}</span>
        {entry.pos ? <span className="badge">{entry.pos}</span> : null}
        {entry.level ? <span className="badge lv">{entry.level}</span> : null}
        {entry.rank ? <span className="badge">rank #{entry.rank}</span> : null}
        {entry.rootKey ? <span className="badge">root: {entry.rootKey}</span> : null}
        {voices?.length ? (
          <AudioButtons target={{ kind: "word", headword: entry.w }} voices={voices} label={entry.w} />
        ) : null}
      </div>
      <div className="ipa">{entry.ipa}</div>
      <div className="word-zh" style={{ marginTop: 4 }}>{entry.zh}</div>

      <div className="root-note">
        <span className="muted">词根</span>
        <div>{entry.root}</div>
      </div>

      {entry.family?.length ? (
        <div style={{ marginTop: 12 }}>
          <div className="muted" style={{ fontSize: 12 }}>词族</div>
          <div className="fam-list">
            {entry.family.map((f) => (
              <span className="badge" key={f}>{f}</span>
            ))}
          </div>
        </div>
      ) : null}

      {entry.domains?.length ? (
        <div style={{ marginTop: 12 }}>
          <div className="muted" style={{ fontSize: 12 }}>领域</div>
          <div className="fam-list">
            {entry.domains.map((d) => (
              <span className="badge" key={d}>{domainZh?.[d] ?? d}</span>
            ))}
          </div>
        </div>
      ) : null}

      {entry.sentenceIds?.length ? (
        <div style={{ marginTop: 12 }}>
          <div className="muted" style={{ fontSize: 12 }}>例句（{entry.sentenceIds.length}）</div>
          <div className="sid-list">
            {entry.sentenceIds.map((id) =>
              onSentenceIdClick ? (
                <button
                  className="badge"
                  key={id}
                  style={{ cursor: "pointer" }}
                  onClick={() => onSentenceIdClick(id)}
                >
                  {id}
                </button>
              ) : (
                <span className="badge" key={id}>{id}</span>
              )
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
