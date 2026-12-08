"use client";

// Landing of a practice mode: what the mode does, how many sentences are
// available / due / new under the filter, the group size and the answer style.
import type { AudioManifest } from "@/lib/audio";
import { MODES } from "@/lib/practice/modes";
import type { PracticeMode } from "@/lib/practice/modes";
import { SIZES } from "@/lib/practice/prefs";
import type { PracticePrefs } from "@/lib/practice/prefs";
import { endOfDay } from "@/lib/srs/format";
import type { StoredCard } from "@/lib/srs/types";

export default function PracticeHome({
  mode,
  ids,
  cards,
  prefs,
  onPrefs,
  audio,
  now,
  onStart,
}: {
  mode: PracticeMode;
  ids: { status: "loading" | "ready" | "error"; ids: string[]; retry: () => void };
  cards: Record<string, StoredCard>;
  prefs: PracticePrefs;
  onPrefs: (patch: Partial<PracticePrefs>) => void;
  audio: AudioManifest;
  now: Date;
  onStart: () => void;
}) {
  const m = MODES[mode];
  let due = 0;
  let fresh = 0;
  const limit = endOfDay(now).getTime();
  for (const id of ids.ids) {
    const rec = cards[id];
    if (!rec) fresh++;
    else if (rec.due <= limit) due++;
  }
  const loading = ids.status !== "ready";
  const size = Math.min(prefs.size, ids.ids.length);
  const needsAudio = mode === "listen" || mode === "dictation";
  const hasAudio = Object.keys(audio.sentences).length > 0;

  const tiles = [
    { label: "可用句子", value: ids.ids.length, note: loading ? "正在读取…" : "当前筛选下可用于本模式" },
    { label: "今日到期", value: due, note: due ? "到期卡片优先出现" : "没有到期的句子" },
    { label: "未学过", value: fresh, note: `已学 ${ids.ids.length - fresh} 句` },
  ];

  return (
    <div>
      <h2 style={{ margin: "0 0 4px" }}>{m.title}</h2>
      <p className="sec-sub">{m.about}</p>

      {ids.status === "error" ? (
        <p className="practice-banner" role="alert">
          句子列表加载失败。
          <button className="chip" onClick={ids.retry}>
            重试
          </button>
        </p>
      ) : null}
      {ids.status === "ready" && needsAudio && !hasAudio ? (
        <p className="practice-banner" role="status">
          音频尚未生成：{mode === "listen" ? "本组改为看中文回忆英文。" : "本组按中文提示写英文。"}
        </p>
      ) : null}

      <div className="practice-tiles">
        {tiles.map((t) => (
          <div className="practice-tile" key={t.label}>
            <div className="label">{t.label}</div>
            <div className="value">{t.value.toLocaleString()}</div>
            <div className="note">{t.note}</div>
          </div>
        ))}
      </div>

      <div className="card practice-start">
        <button className="btn primary big" onClick={onStart} disabled={loading || !size}>
          {loading ? "正在加载…" : size ? `开始 · 本组 ${size} 句` : "该筛选下没有可用于本模式的句子"}
        </button>
        <ul className="key-help">
          {m.keys.map((k) => (
            <li key={k}>{k}</li>
          ))}
        </ul>
      </div>

      <details className="card practice-settings">
        <summary>设置</summary>
        <div className="setting-row">
          <label className="filter-field">
            <span>每组句数</span>
            <select className="chip" value={prefs.size} onChange={(e) => onPrefs({ size: Number(e.target.value) })}>
              {SIZES.map((n) => (
                <option key={n} value={n}>
                  {n} 句
                </option>
              ))}
            </select>
          </label>
          {mode === "cloze" ? (
            <label className="filter-field">
              <span>答题方式</span>
              <select className="chip" value={prefs.clozeChoice ? "choice" : "type"} onChange={(e) => onPrefs({ clozeChoice: e.target.value === "choice" })}>
                <option value="type">输入单词</option>
                <option value="choice">四选一</option>
              </select>
            </label>
          ) : null}
          {mode === "collocation" ? (
            <label className="filter-field">
              <span>纠错方式</span>
              <select className="chip" value={prefs.collocTyped ? "type" : "choice"} onChange={(e) => onPrefs({ collocTyped: e.target.value === "type" })}>
                <option value="choice">点出错误 + 选择</option>
                <option value="type">直接输入正确形式</option>
              </select>
            </label>
          ) : null}
        </div>
        <p className="muted" style={{ fontSize: 12, margin: "12px 0 0" }}>
          每句的进度和到期复习共用同一套 FSRS 记录；答错的句子会在本组末尾再出现一次。
        </p>
      </details>
    </div>
  );
}
