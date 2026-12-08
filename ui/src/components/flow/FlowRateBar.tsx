"use client";

// Self-rating for the reading flow: 认识 / 模糊 / 不认识 map to Good / Hard /
// Again. Each button previews the interval the rating would schedule. Colors
// are secondary (a dot); the label always carries the meaning.
import { formatUntil } from "@/lib/srs/format";
import type { DueLabel } from "@/lib/srs/queue";
import { GRADE_ZH } from "@/lib/srs/types";
import type { Grade } from "@/lib/srs/types";

const OPTIONS: { grade: Grade; label: string; tone: string }[] = [
  { grade: 3, label: "认识", tone: "good" },
  { grade: 2, label: "模糊", tone: "warn" },
  { grade: 1, label: "不认识", tone: "crit" },
];

/** Next-review marker shown in the sentence card header. */
export function DueBadge({ due }: { due: DueLabel }) {
  return (
    <span className={`badge due-badge due-${due.tone}`} title={due.title}>
      <i className="dot" aria-hidden />
      {due.text}
    </span>
  );
}

export default function FlowRateBar({
  previews,
  now,
  locked,
  lastGrade,
  onRate,
  onUndo,
}: {
  /** Epoch ms at which each rating would put the card due. */
  previews: Record<Grade, number>;
  now: Date;
  /** True once the current sentence has been rated (prevents double writes). */
  locked: boolean;
  lastGrade?: Grade;
  onRate: (grade: Grade) => void;
  onUndo: () => void;
}) {
  return (
    <div className="rate-bar" role="group" aria-label="自评（写入复习计划）">
      <span className="rate-caption">自评</span>
      {OPTIONS.map((o) => (
        <button
          key={o.grade}
          type="button"
          className={`rate-btn st-${o.tone}`}
          disabled={locked}
          onClick={() => onRate(o.grade)}
          title={locked ? "本句已记录，可用撤销后重评" : `等同 FSRS 的 ${GRADE_ZH[o.grade]}`}
        >
          <i className="dot" aria-hidden />
          <span className="rate-name">{o.label}</span>
          <span className="rate-ivl">{formatUntil(previews[o.grade], now)}</span>
        </button>
      ))}
      {locked ? (
        <span className="rate-locked" role="status">
          已记录：{OPTIONS.find((o) => o.grade === lastGrade)?.label ?? ""}
          <button className="chip" onClick={onUndo}>
            撤销
          </button>
        </span>
      ) : null}
    </div>
  );
}
