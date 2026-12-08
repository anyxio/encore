import type { Category, Coverage } from "@/lib/types";
import { CATEGORY_ORDER, CATEGORY_ZH } from "@/lib/types";

/** Per-domain progress meters, grouped by category. Single hue; the track is a
 *  lighter step of the same ramp so progress reads across the whole bar. */
export default function ProgressMeters({ coverage }: { coverage: Coverage }) {
  const cats: Category[] = CATEGORY_ORDER;
  return (
    <div>
      {cats.map((cat) => {
        const domains = Object.entries(coverage.perDomain).filter(([, d]) => d.category === cat);
        if (!domains.length) return null;
        return (
          <div key={cat} style={{ marginBottom: 14 }}>
            <div className="muted" style={{ fontSize: 12, margin: "8px 0 2px" }}>
              {CATEGORY_ZH[cat]}
            </div>
            {domains.map(([key, d]) => {
              const pct = Math.min(1, d.target ? d.current / d.target : 0);
              return (
                <div className="meter-row" key={key} title={`${d.zh}：${d.current} / ${d.target}（${(pct * 100).toFixed(1)}%）`}>
                  <span className="name">{d.zh}</span>
                  <span className="meter-track">
                    <span className={`meter-fill${pct >= 1 ? " full" : ""}`} style={{ width: `${pct * 100}%` }} />
                  </span>
                  <span className="nums">
                    {d.current}/{d.target}
                  </span>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
