// Server-only, request-time access to the root clusters for the /api/graph
// route handler: index/root-clusters.json and the rank of its words (from
// the word index) are read on first use and kept in memory for the life of the
// server process, as a GraphData payload.

import { promises as fs } from "node:fs";
import path from "node:path";
import { graphDataFrom } from "./graphData";
import { INDEX_ROOT } from "./sentenceStore";
import type { GraphData, RootCluster, RootClusters } from "./types";
import { wordIndex } from "./wordStore";

const CLUSTERS_FILE = path.join(INDEX_ROOT, "root-clusters.json");

let loaded: Promise<GraphData> | null = null;

function readGraph(): Promise<GraphData> {
  return Promise.all([
    fs.readFile(/* turbopackIgnore: true */ CLUSTERS_FILE, "utf8").then((raw) => (JSON.parse(raw) as RootClusters).clusters ?? ([] as RootCluster[])),
    wordIndex(),
  ])
    .then(([clusters, words]) => graphDataFrom(clusters, words))
    .catch((err: unknown) => {
      loaded = null; // a failed read must not poison later requests
      throw err;
    });
}

/** Clusters plus the rank of every word that has one. */
export function graphData(): Promise<GraphData> {
  if (!loaded) loaded = readGraph();
  return loaded;
}
