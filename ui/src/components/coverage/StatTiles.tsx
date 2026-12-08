import type { Coverage } from "@/lib/types";

/** KPI row of stat tiles — not charts; the numbers are the message. */
export default function StatTiles({ coverage }: { coverage: Coverage }) {
  const t = coverage.totals;
  const a = coverage.anchor;
  const tiles: { label: string; value: string; note?: string }[] = [
    { label: "句子", value: t.sentences.toLocaleString(), note: `${t.batches} 个批次` },
    { label: "词族", value: t.wordFamilies.toLocaleString(), note: `≈${t.estimatedLemmas.toLocaleString()} lemmas` },
    { label: "短语搭配", value: t.phrases.toLocaleString() },
    { label: "词根星系", value: t.rootClusters.toLocaleString() },
    { label: "2 万锚点覆盖率", value: `${a.pct}%`, note: `${a.covered} / ${a.anchorSize.toLocaleString()}` },
  ];
  return (
    <div className="kpi-row">
      {tiles.map((s) => (
        <div className="stat-tile" key={s.label}>
          <div className="label">{s.label}</div>
          <div className="value">{s.value}</div>
          {s.note ? <div className="note">{s.note}</div> : null}
        </div>
      ))}
    </div>
  );
}
