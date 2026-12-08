/** Horizontal bar list — single hue for plain magnitude; `ordinal` walks the
 *  blue ramp for ordered categories (levels, i+n tiers). Values sit at the
 *  bar tip in ink tokens, never in the series color. */
export default function DistBars({
  data,
  ordinal = false,
  zh,
}: {
  data: { label: string; value: number }[];
  ordinal?: boolean;
  zh?: Record<string, string>;
}) {
  const max = Math.max(...data.map((d) => d.value), 1);
  const cls = ["o1", "o2", "o3", "o4", "o5"];
  return (
    <div>
      {data.map((d, i) => (
        <div className="bar-row" key={d.label} title={`${zh?.[d.label] ?? d.label}：${d.value}`}>
          <span className="name">{zh?.[d.label] ?? d.label}</span>
          <span className="bar-track">
            <span
              className={`bar-fill${ordinal ? ` ${cls[Math.min(i, cls.length - 1)]}` : ""}`}
              style={{ width: `${(d.value / max) * 100}%` }}
            />
          </span>
          <span className="val">{d.value}</span>
        </div>
      ))}
    </div>
  );
}
