// Build a graphology graph from root clusters: one hub per rootKey with its
// words on a ring around it ("constellation"), hubs laid out on a grid.
// Pure module — runs identically on client.
import Graph from "graphology";
import type { RootCluster } from "./types";

const CANVAS_W = 1600;
const CANVAS_H = 1100;

function clusterColor(i: number, l = 62): string {
  // golden-angle hue walk keeps adjacent clusters separable; lightness pinned
  // into a mid band for the dark canvas (identity is also spatial: each
  // cluster is its own constellation, plus labels — color is reinforcement).
  const hue = (i * 137.508) % 360;
  return `hsl(${hue.toFixed(1)}, 62%, ${l}%)`;
}

function sizeFromRank(rank?: number): number {
  if (!rank) return 3.5;
  const s = 13 - Math.log10(rank) * 2.4; // rank 33 -> ~9.3, rank 50k -> ~2.6
  return Math.max(2.6, Math.min(10, s));
}

/** `ranks`: frequency rank by lowercased word (GraphData.ranks); an unranked word gets the default size. */
export function buildGraph(clusters: RootCluster[], ranks: Map<string, number>): Graph {
  const g = new Graph({ multi: false });
  const n = clusters.length;
  const cols = Math.max(1, Math.round(Math.sqrt((n * CANVAS_W) / CANVAS_H)));
  const rows = Math.ceil(n / cols);
  const cellW = CANVAS_W / cols;
  const cellH = CANVAS_H / rows;
  const maxRing = Math.min(cellW, cellH) * 0.46;

  clusters.forEach((c, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const hx = (col + 0.5) * cellW + Math.sin(i * 7.3) * cellW * 0.08;
    const hy = (row + 0.5) * cellH + Math.cos(i * 5.1) * cellH * 0.08;
    const hubId = `root:${c.rootKey}`;
    g.addNode(hubId, {
      x: hx,
      y: hy,
      size: Math.min(14, 7 + c.size * 0.5),
      color: clusterColor(i, 74),
      label: c.rootKey,
      kind: "root",
      rootKey: c.rootKey,
      clusterIndex: i,
    });
    const ring = Math.min(maxRing, 26 + c.size * 11);
    c.words.forEach((w, j) => {
      const id = `w:${w}`;
      if (g.hasNode(id)) return; // word already placed in an earlier cluster
      const a = (2 * Math.PI * j) / c.words.length + (i % 7) * 0.35;
      const rr = ring * (0.6 + 0.4 * Math.abs(Math.sin(j * 3.7 + i)));
      g.addNode(id, {
        x: hx + Math.cos(a) * rr,
        y: hy + Math.sin(a) * rr,
        size: sizeFromRank(ranks.get(w.toLowerCase())),
        color: clusterColor(i),
        label: w,
        kind: "word",
        rootKey: c.rootKey,
        clusterIndex: i,
      });
      g.addEdge(hubId, id, { size: 0.5, color: "rgba(150,148,140,0.22)" });
    });
  });
  return g;
}

export function topClusters(clusters: RootCluster[], top: number): RootCluster[] {
  return [...clusters].sort((a, b) => b.size - a.size).slice(0, top);
}
