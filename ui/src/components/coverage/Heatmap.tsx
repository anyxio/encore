import type { Coverage } from "@/lib/types";

const TENSE_ZH: Record<string, string> = {
  "present-simple": "一般现在",
  "present-continuous": "现在进行",
  "present-perfect": "现在完成",
  "present-perfect-continuous": "现在完成进行",
  "past-simple": "一般过去",
  "past-continuous": "过去进行",
  "past-perfect": "过去完成",
  "past-perfect-continuous": "过去完成进行",
  "future-simple": "一般将来",
  "future-continuous": "将来进行",
  "future-perfect": "将来完成",
  "future-perfect-continuous": "将来完成进行",
  "past-future-simple": "一般过去将来",
  "past-future-continuous": "过去将来进行",
  "past-future-perfect": "过去将来完成",
  "past-future-perfect-continuous": "过去将来完成进行",
};

function cellClass(count: number, max: number): string {
  if (!count) return "zero";
  const t = count / max;
  if (t <= 0.08) return "c0";
  if (t <= 0.18) return "c1";
  if (t <= 0.3) return "c2";
  if (t <= 0.45) return "c3";
  if (t <= 0.6) return "c4";
  if (t <= 0.78) return "c5";
  if (t <= 0.92) return "c6";
  return "c7";
}

/** Tense × domain matrix as a sequential-blue heatmap (magnitude job). */
export default function Heatmap({ coverage }: { coverage: Coverage }) {
  const domains = [...new Set(Object.values(coverage.tenseMatrix).flatMap((t) => Object.keys(t.byDomain)))].sort();
  const tenses = Object.entries(coverage.tenseMatrix).sort((a, b) => b[1].total - a[1].total);
  const max = Math.max(...tenses.map(([, t]) => Math.max(...Object.values(t.byDomain), 0)));
  const totalAll = tenses.reduce((s, [, t]) => s + t.total, 0);

  return (
    <div className="hm-scroll">
      <table className="hm-table">
        <thead>
          <tr>
            <th className="rowh">时态 × 领域</th>
            {domains.map((d) => (
              <th key={d} style={{ textAlign: "center" }}>
                {coverage.perDomain[d]?.zh ?? d}
              </th>
            ))}
            <th style={{ textAlign: "center" }}>合计</th>
          </tr>
        </thead>
        <tbody>
          {tenses.map(([tense, data]) => (
            <tr key={tense}>
              <th className="rowh" title={tense}>
                {TENSE_ZH[tense] ?? tense}
              </th>
              {domains.map((d) => {
                const n = data.byDomain[d] ?? 0;
                return (
                  <td key={d}>
                    <span className={`hm-cell ${cellClass(n, max)}`} title={`${TENSE_ZH[tense] ?? tense} · ${coverage.perDomain[d]?.zh ?? d}：${n} 句`}>
                      {n || "·"}
                    </span>
                  </td>
                );
              })}
              <td>
                <span className="hm-cell total" title={`${TENSE_ZH[tense] ?? tense} 合计`}>
                  {data.total}
                </span>
              </td>
            </tr>
          ))}
          <tr>
            <th className="rowh">合计</th>
            {domains.map((d) => {
              const n = tenses.reduce((s, [, t]) => s + (t.byDomain[d] ?? 0), 0);
              return (
                <td key={d}>
                  <span className="hm-cell total">{n}</span>
                </td>
              );
            })}
            <td>
              <span className="hm-cell total">{totalAll}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
