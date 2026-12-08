"use client";

// Four-key self-rating with the interval each rating would schedule.

import { formatUntil } from "@/lib/srs/format";
import { GRADES, GRADE_ZH } from "@/lib/srs/types";
import type { Grade } from "@/lib/srs/types";

const TONE: Record<Grade, string> = { 1: "crit", 2: "warn", 3: "good", 4: "info" };

export default function GradeRow({
  previews,
  now,
  onRate,
}: {
  /** Epoch ms at which each rating would put the sentence due. */
  previews: Record<Grade, number>;
  now: Date;
  onRate: (grade: Grade) => void;
}) {
  return (
    <div className="grade-row" role="group" aria-label="评分">
      {GRADES.map((g) => (
        <button key={g} type="button" className={`rate-btn grade-btn st-${TONE[g]}`} onClick={() => onRate(g)}>
          <span className="grade-top">
            <span className="rate-name">
              <i className="dot" aria-hidden />
              {GRADE_ZH[g]}
            </span>
            <kbd className="kbd">{g}</kbd>
          </span>
          <span className="rate-ivl">{formatUntil(previews[g], now)}</span>
        </button>
      ))}
    </div>
  );
}
