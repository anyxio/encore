import "./coverage.css";
import DistBars from "@/components/coverage/DistBars";
import Heatmap from "@/components/coverage/Heatmap";
import ProgressMeters from "@/components/coverage/ProgressMeters";
import StatTiles from "@/components/coverage/StatTiles";
import { loadCoverage } from "@/lib/data";

const LEVEL_ORDER = ["A1", "A2", "B1", "B2", "C1", "C2"];
const REGISTER_ZH: Record<string, string> = { spoken: "口语", neutral: "中性", formal: "正式" };
const DIFF_ZH: Record<string, string> = { "i+1": "i+1 顺手", "i+2": "i+2 略挑战", "i+3": "i+3 攻坚" };

export default async function CoveragePage() {
  const coverage = await loadCoverage();
  const levels = LEVEL_ORDER.filter((l) => coverage.levelDist[l]).map((l) => ({ label: l, value: coverage.levelDist[l] }));
  const registers = Object.entries(coverage.registerDist).map(([label, value]) => ({ label, value }));
  const diffs = ["i+1", "i+2", "i+3"].filter((d) => coverage.diffDist[d]).map((d) => ({ label: d, value: coverage.diffDist[d] }));
  const patterns = Object.entries(coverage.patternCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([label, value]) => ({ label, value }));

  return (
    <main className="page-wrap">
      <h2 style={{ margin: "0 0 4px" }}>数据总览</h2>
      <p className="sec-sub">构建时读取 index/coverage.json · 静态渲染</p>

      <StatTiles coverage={coverage} />

      <div className="cover-grid" style={{ marginBottom: 24 }}>
        <section className="card">
          <h3 className="sec-title">领域进度</h3>
          <p className="sec-sub">当前 / 目标句量</p>
          <ProgressMeters coverage={coverage} />
        </section>
        <section className="card">
          <h3 className="sec-title">分布</h3>
          <p className="sec-sub">语域 · 级别 · 难度</p>
          <h4 className="muted" style={{ margin: "10px 0 2px", fontSize: 12 }}>语域</h4>
          <DistBars data={registers} zh={REGISTER_ZH} />
          <h4 className="muted" style={{ margin: "14px 0 2px", fontSize: 12 }}>级别（有序色阶）</h4>
          <DistBars data={levels} ordinal />
          <h4 className="muted" style={{ margin: "14px 0 2px", fontSize: 12 }}>难度</h4>
          <DistBars data={diffs} ordinal zh={DIFF_ZH} />
        </section>
      </div>

      <section className="card" style={{ marginBottom: 24 }}>
        <h3 className="sec-title">时态 × 领域矩阵</h3>
        <p className="sec-sub">颜色深度 ∝ 句量（单色序数色阶）· 悬停看精确数</p>
        <Heatmap coverage={coverage} />
      </section>

      <section className="card">
        <h3 className="sec-title">高频句型 Top 12</h3>
        <p className="sec-sub">patterns 计数（共 {Object.keys(coverage.patternCounts).length} 种句型）</p>
        <DistBars data={patterns} />
      </section>
    </main>
  );
}
