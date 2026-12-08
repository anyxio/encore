"use client";

// Root constellation: sigma.js over the graphology graph built from
// root-clusters. The page carries no graph data: the clusters with the rank of
// each word (GET /api/graph) are fetched when the component mounts, and the
// entry of a clicked word (GET /api/word/<headword>) when it is clicked.
// Click a node (word or root hub) for its card.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type Sigma from "sigma";
import { useFontsReady } from "@/hooks/useFontsReady";
import type { Voice } from "@/lib/audio";
import { fetchGraph } from "@/lib/graphLookup";
import { buildGraph, topClusters } from "@/lib/graphLayout";
import type { WordLookup } from "@/lib/wordLookup";
import { fetchWord, peekWord } from "@/lib/wordLookup";
import type { GraphData, RootCluster, WordEntry } from "@/lib/types";
import WordCard from "./WordCard";

type Pick =
  | { kind: "word"; status: "loading" }
  | { kind: "word"; status: "ready"; entry: WordEntry; voices: Voice[] }
  | { kind: "root"; cluster: RootCluster };

const NO_CLUSTERS: RootCluster[] = [];

/**
 * Move the camera onto a graph point. The camera's x/y live in sigma's normalized frame,
 * so graph coordinates are converted first; passing them as-is sent the whole graph
 * off-screen.
 */
function focusGraphPoint(sigma: Sigma, x: number, y: number, ratio: number, duration: number) {
  const framed = sigma.viewportToFramedGraph(sigma.graphToViewport({ x, y }));
  sigma.getCamera().animate({ x: framed.x, y: framed.y, ratio }, { duration });
}

export default function GraphView({ domainZh }: { domainZh: Record<string, string> }) {
  const fontsReady = useFontsReady();
  const [data, setData] = useState<GraphData | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [top, setTop] = useState(30);
  const [pick, setPick] = useState<Pick | null>(null);
  const [query, setQuery] = useState("");
  const holder = useRef<HTMLDivElement>(null);
  const sigmaRef = useRef<Sigma | null>(null);
  // Ticket of the latest pick: a lookup that lands after a newer click, or
  // after the panel was closed, is dropped.
  const pickSeq = useRef(0);

  useEffect(() => {
    let live = true;
    fetchGraph().then(
      (g) => {
        if (live) setData(g);
      },
      () => {
        if (live) setFailed(true);
      }
    );
    return () => {
      live = false;
    };
  }, [attempt]);

  const clusters = useMemo(() => data?.clusters ?? NO_CLUSTERS, [data]);
  const shown = useMemo(() => (top >= clusters.length ? clusters : topClusters(clusters, top)), [clusters, top]);
  const ranks = useMemo(() => new Map(Object.entries(data?.ranks ?? {})), [data]);
  const graph = useMemo(() => buildGraph(shown, ranks), [shown, ranks]);

  const pickRoot = useCallback((rootKey: string) => {
    pickSeq.current += 1;
    const cluster = shown.find((c) => c.rootKey === rootKey);
    if (cluster) setPick({ kind: "root", cluster });
  }, [shown]);

  const closePick = useCallback(() => {
    pickSeq.current += 1;
    setPick(null);
  }, []);

  /** Show the card of a word node; the entry is cached after the first lookup. */
  const pickWord = useCallback((headword: string) => {
    const seq = ++pickSeq.current;
    const settle = (hit: WordLookup | null) => {
      if (seq !== pickSeq.current) return;
      setPick(hit ? { kind: "word", status: "ready", entry: hit.entry, voices: hit.voices } : null);
    };
    const hit = peekWord(headword);
    if (hit !== undefined) {
      settle(hit);
      return;
    }
    setPick({ kind: "word", status: "loading" });
    fetchWord(headword).then(settle, () => settle(null)); // not in the index (or unreachable): the panel closes
  }, []);

  useEffect(() => {
    if (!data || !fontsReady || !holder.current) return;
    let disposed = false;
    let sigma: Sigma | null = null;
    const fontFamily = getComputedStyle(document.body).fontFamily;

    // Dynamic import: sigma's WebGL programs touch browser globals at module
    // scope, which would break the Node prerender pass.
    import("sigma").then(({ default: SigmaCtor }) => {
      if (disposed || !holder.current) return;
      sigma = new SigmaCtor(graph, holder.current, {
        labelFont: fontFamily,
        labelSize: 12,
        labelWeight: "500",
        labelColor: { color: "#c3c2b7" },
        labelDensity: 0.4,
        labelGridCellSize: 90,
        labelRenderedSizeThreshold: 6,
        defaultEdgeColor: "rgba(150,148,140,0.22)",
        minCameraRatio: 0.03,
        maxCameraRatio: 8,
        enableEdgeEvents: false,
      });
      sigmaRef.current = sigma;

      const onClick = ({ node }: { node: string }) => {
        const attrs = graph.getNodeAttributes(node);
        const id = String(node);
        if (attrs.kind === "root") pickRoot(attrs.rootKey);
        else pickWord(id.slice(2));
        if (sigma) focusGraphPoint(sigma, attrs.x, attrs.y, 0.5, 250);
      };
      sigma.on("clickNode", onClick);
      sigma.on("clickStage", closePick);
    });

    return () => {
      disposed = true;
      sigma?.kill();
      sigmaRef.current = null;
    };
  }, [graph, fontsReady, data, pickRoot, pickWord, closePick]);

  const search = () => {
    const q = query.trim().toLowerCase();
    if (!q || !sigmaRef.current) return;
    for (const node of graph.nodes()) {
      if (node.slice(2).toLowerCase() === q || `root:${q}` === node) {
        const attrs = graph.getNodeAttributes(node);
        if (attrs.kind === "root") pickRoot(q);
        else pickWord(q);
        focusGraphPoint(sigmaRef.current, attrs.x, attrs.y, 0.4, 300);
        return;
      }
    }
  };

  return (
    <div style={{ position: "relative" }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 12 }}>
        <span className="sec-title" style={{ margin: 0 }}>词根星座</span>
        <span className="muted" style={{ fontSize: 13 }}>
          {data
            ? `${shown.length} 个词根 · ${graph.order - shown.length} 个词节点 · 点大小 ∝ 词频排名`
            : failed
              ? "词根数据未加载"
              : "词根数据加载中…"}
        </span>
        <span style={{ flex: 1 }} />
        <input
          className="chip"
          style={{ minWidth: 150 }}
          placeholder="搜索单词 / 词根…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && search()}
        />
        <select className="chip" value={top} onChange={(e) => setTop(Number(e.target.value))}>
          <option value={15}>Top 15 词根</option>
          <option value={30}>Top 30 词根</option>
          <option value={60}>Top 60 词根</option>
          <option value={99999}>全部</option>
        </select>
      </div>

      <div style={{ position: "relative" }}>
        <div
          ref={holder}
          style={{
            height: "calc(100vh - 210px)",
            minHeight: 480,
            borderRadius: 14,
            border: "1px solid var(--grid)",
            background: "#101012",
          }}
        />
        {data ? null : (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              fontSize: 14,
            }}
            role="status"
          >
            {failed ? (
              <>
                词根数据加载失败
                <button
                  className="btn"
                  onClick={() => {
                    setFailed(false);
                    setAttempt((n) => n + 1);
                  }}
                >
                  重试
                </button>
              </>
            ) : (
              "词根星系加载中…"
            )}
          </div>
        )}
      </div>

      {pick ? (
        <div
          className="card"
          style={{ position: "absolute", top: 60, right: 24, width: 330, maxHeight: "70vh", overflow: "auto" }}
        >
          <button className="btn" style={{ float: "right", padding: "2px 10px" }} onClick={closePick} aria-label="关闭词卡">
            ×
          </button>
          {pick.kind === "word" ? (
            pick.status === "loading" ? (
              <div className="muted" style={{ fontSize: 13 }}>
                词卡加载中…
              </div>
            ) : (
              <WordCard entry={pick.entry} domainZh={domainZh} voices={pick.voices} />
            )
          ) : (
            <div>
              <div className="word-h">*{pick.cluster.rootKey}</div>
              <div className="muted" style={{ fontSize: 13, marginBottom: 8 }}>
                词根星系 · {pick.cluster.size} 词
              </div>
              <div className="fam-list">
                {pick.cluster.words.map((w) => (
                  <span className="badge" key={w}>{w}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
