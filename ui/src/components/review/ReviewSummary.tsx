"use client";

// End-of-batch summary: accuracy, time, rating breakdown, when the next batch is due.
import { formatDuration } from "@/lib/srs/format";
import { describeNextBatch } from "@/lib/srs/queue";
import type { SessionResult } from "@/lib/srs/session";
import { GRADES, GRADE_ZH } from "@/lib/srs/types";

const TONE: Record<number, string> = { 1: "crit", 2: "warn", 3: "good", 4: "info" };

export default function ReviewSummary({
  result,
  nextAt,
  batchCount,
  now,
  onNext,
  onHome,
}: {
  result: SessionResult;
  nextAt: number | null;
  batchCount: number;
  now: Date;
  onNext: () => void;
  onHome: () => void;
}) {
  const correct = result.counts[3] + result.counts[4];
  const tiles = [
    {
      label: "正确率",
      value: result.accuracy === null ? "—" : `${Math.round(result.accuracy * 100)}%`,
      note: result.reviews ? `一般 + 简单 ${correct} / 共 ${result.reviews} 次评分` : "本组没有评分",
    },
    { label: "用时", value: formatDuration(result.elapsedMs), note: result.completed ? "本组全部完成" : "提前结束" },
    { label: "本组已学", value: `${result.seen} / ${result.total}`, note: `本组 ${result.total} 张 · 共 ${result.reviews} 次评分` },
  ];

  return (
    <div>
      <h2 style={{ margin: "0 0 4px" }}>{result.completed ? "本组完成" : "本组已结束"}</h2>
      <p className="sec-sub">FSRS 已按本次评分更新每张卡的到期时间</p>

      <div className="review-tiles">
        {tiles.map((t) => (
          <div className="review-tile" key={t.label}>
            <div className="label">{t.label}</div>
            <div className="value">{t.value}</div>
            <div className="note">{t.note}</div>
          </div>
        ))}
      </div>

      <div className="card review-summary">
        <h3 className="sec-title">评分分布</h3>
        <div className="grade-breakdown">
          {GRADES.map((g) => (
            <span className={`badge st-${TONE[g]}`} key={g}>
              <i className="dot" aria-hidden />
              {GRADE_ZH[g]} {result.counts[g]}
            </span>
          ))}
        </div>
        <div className="review-next" role="status">
          {describeNextBatch(nextAt, batchCount, now)}
        </div>
        <div className="stack-ops">
          <button className="btn primary" onClick={onNext} disabled={!batchCount}>
            再来一组
          </button>
          <button className="btn" onClick={onHome}>
            返回
          </button>
        </div>
      </div>
    </div>
  );
}
