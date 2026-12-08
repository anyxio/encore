import GraphView from "@/components/GraphView";
import { domainZhFromCoverage, loadCoverage } from "@/lib/data";

// 词根星座图. The page carries no graph data: GraphView fetches the clusters
// (GET /api/graph) when it mounts, and the entry of each clicked word separately.
export default async function GraphPage() {
  const coverage = await loadCoverage();
  return (
    <main className="page-wrap">
      <GraphView domainZh={domainZhFromCoverage(coverage)} />
    </main>
  );
}
