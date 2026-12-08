"use client";

// Landing of the review mode: today's queue at a glance, start button, settings.
// The three numbers are stat tiles (the numbers are the message, ink only).
import { useSrsStore } from "@/hooks/useSrs";
import { describeNextBatch } from "@/lib/srs/queue";
import ReviewSettings from "./ReviewSettings";

export default function ReviewHome({
  due,
  learning,
  fresh,
  studied,
  total,
  batchCount,
  newInBatch,
  nextAt,
  now,
  onStart,
}: {
  due: number;
  learning: number;
  fresh: number;
  studied: number;
  total: number;
  batchCount: number;
  newInBatch: number;
  nextAt: number | null;
  now: Date;
  onStart: () => void;
}) {
  const srs = useSrsStore();

  const tiles = [
    { label: "今日到期", value: due, note: due ? `含学习中 ${learning} 张` : "没有到期卡片" },
    { label: "新卡", value: fresh, note: newInBatch ? `本组纳入 ${newInBatch} 张` : fresh ? "本组不纳入新卡" : "该范围已全部学过" },
    { label: "已学", value: studied, note: `共 ${total.toLocaleString()} 句 · 累计复习 ${srs.stats.reviews.toLocaleString()} 次` },
  ];

  const next = describeNextBatch(nextAt, batchCount, now);

  return (
    <div>
      <h2 style={{ margin: "0 0 4px" }}>到期复习</h2>
      <p className="sec-sub">按 FSRS 排程 · 一句一卡 · 进度保存在本机浏览器</p>

      {srs.error ? (
        <p className="review-banner" role="alert">
          {srs.error}
        </p>
      ) : null}

      <div className="review-tiles">
        {tiles.map((t) => (
          <div className="review-tile" key={t.label}>
            <div className="label">{t.label}</div>
            <div className="value">{t.value.toLocaleString()}</div>
            <div className="note">{t.note}</div>
          </div>
        ))}
      </div>

      <div className="card review-start">
        <button className="btn primary big" onClick={onStart} disabled={!batchCount}>
          {batchCount ? `开始复习 · 本组 ${batchCount} 张` : "暂无可学卡片"}
        </button>
        <div className="review-next" role="status">
          {next}
        </div>
      </div>

      <ReviewSettings />
    </div>
  );
}
