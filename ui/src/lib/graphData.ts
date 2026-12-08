// What the graph page needs to draw the constellation: the root clusters and,
// per word, the frequency rank that sets the node size. Built on the server for
// GET /api/graph (lib/clusterStore), consumed by components/GraphView. A
// clicked word gets its full entry from GET /api/word/<headword>.
import type { GraphData, RootCluster, WordEntry } from "./types";

/** Ranks of the cluster words that have one; the others draw at the default size. */
export function graphDataFrom(clusters: RootCluster[], words: Map<string, WordEntry>): GraphData {
  const ranks: Record<string, number> = {};
  for (const c of clusters) {
    for (const w of c.words) {
      const rank = words.get(w.toLowerCase())?.rank;
      if (rank) ranks[w.toLowerCase()] = rank;
    }
  }
  return { clusters, ranks };
}
