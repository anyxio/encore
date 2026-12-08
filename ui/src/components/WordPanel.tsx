"use client";

import type { Voice } from "@/lib/audio";
import type { WordEntry } from "@/lib/types";
import WordCard from "./WordCard";

export default function WordPanel({
  entry,
  fromSentenceId,
  domainZh,
  voices,
  onClose,
  onJumpSentence,
}: {
  entry: WordEntry;
  fromSentenceId?: string;
  domainZh?: Record<string, string>;
  /** Voices with audio for the picked headword (from the build-time manifest). */
  voices?: Voice[];
  onClose: () => void;
  onJumpSentence?: (id: string) => void;
}) {
  return (
    <aside className="card word-panel">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span className="muted" style={{ fontSize: 12 }}>
          词卡{fromSentenceId ? ` · 出自 ${fromSentenceId}` : ""}
        </span>
        <button className="btn" style={{ padding: "2px 10px" }} onClick={onClose} aria-label="关闭词卡">
          ×
        </button>
      </div>
      <div style={{ marginTop: 8 }}>
        <WordCard entry={entry} domainZh={domainZh} voices={voices} />
      </div>
      {entry.sentenceIds?.length && onJumpSentence ? (
        <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>
          点击上方例句 id 可跳转
        </div>
      ) : null}
    </aside>
  );
}
