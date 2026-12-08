// Client-side access to GET /api/graph: the root clusters with the rank of
// each word, fetched when the graph page mounts and kept for the tab.

import type { GraphData } from "./types";

let loaded: Promise<GraphData> | null = null;

/** The graph data; a failure is forgotten so a retry can try again. */
export function fetchGraph(): Promise<GraphData> {
  if (!loaded) {
    loaded = fetch("/api/graph").then(async (res): Promise<GraphData> => {
      if (!res.ok) throw new Error(`GET /api/graph 返回 ${res.status}`);
      return (await res.json()) as GraphData;
    });
    const forget = () => {
      loaded = null;
    };
    loaded.then(forget, forget);
  }
  return loaded;
}
