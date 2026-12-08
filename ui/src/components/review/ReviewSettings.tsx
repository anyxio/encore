"use client";

// Review settings, persisted with the scheduling state (localStorage).
import { srsActions, useSrsStore } from "@/hooks/useSrs";
import { VOICES, VOICE_ZH } from "@/lib/audio";
import { BATCH_SIZES, NEW_LIMITS } from "@/lib/srs/types";

export default function ReviewSettings() {
  const srs = useSrsStore();
  const { settings } = srs;

  // Keep a non-preset value selectable instead of silently showing another one.
  const sizes = BATCH_SIZES.includes(settings.batchSize) ? BATCH_SIZES : [...BATCH_SIZES, settings.batchSize].sort((a, b) => a - b);

  const reset = () => {
    if (window.confirm("清空全部复习进度？所有句子的排程和统计都会删除，且无法恢复。")) srsActions.resetAll();
  };

  return (
    <details className="card review-settings">
      <summary>设置</summary>
      <div className="setting-row">
        <label className="filter-field">
          <span>每组数量</span>
          <select
            className="chip"
            value={settings.batchSize}
            onChange={(e) => srsActions.updateSettings({ batchSize: Number(e.target.value) })}
          >
            {sizes.map((n) => (
              <option key={n} value={n}>
                {n} 张
              </option>
            ))}
          </select>
        </label>
        <label className="filter-field">
          <span>每组新卡上限</span>
          <select
            className="chip"
            value={settings.newPerBatch ?? ""}
            onChange={(e) => srsActions.updateSettings({ newPerBatch: e.target.value === "" ? null : Number(e.target.value) })}
          >
            <option value="">不限（补满本组）</option>
            {NEW_LIMITS.map((n) => (
              <option key={n} value={n}>
                {n === 0 ? "0 张（只复习到期）" : `${n} 张`}
              </option>
            ))}
          </select>
        </label>
        <label className="filter-field">
          <span>空格播放音色</span>
          <select className="chip" value={settings.voice} onChange={(e) => srsActions.updateSettings({ voice: e.target.value === "male" ? "male" : "female" })}>
            {VOICES.map((v) => (
              <option key={v} value={v}>
                {VOICE_ZH[v]}
              </option>
            ))}
          </select>
        </label>
        <button className="btn" onClick={reset}>
          清空学习记录
        </button>
      </div>
      <p className="muted" style={{ fontSize: 12, margin: "12px 0 0" }}>
        四键评分对应 FSRS 的 Again / Hard / Good / Easy。仍在学习步进中的卡片会排到本组末尾，再出现一次。
      </p>
    </details>
  );
}
