"use client";

// The card on screen of the reading flow. Takes the ids of the current filter
// and the position to show: that sentence is fetched (GET /api/sentence) and
// the next few are prefetched (lib/flow/api). While a card is still loading
// the one before it stays on screen, so paging never blanks the column.

import { useCallback, useEffect, useState } from "react";
import { PREFETCH_AHEAD, fetchFlowSentence, peekFlowSentence, prefetchFlowSentences } from "@/lib/flow/api";
import type { FlowSentence } from "@/lib/flow/api";

export type FlowStatus = "loading" | "ready" | "error";

/** What the flow last settled on: a target id and how its load ended. */
interface LoadState {
  id: string | null;
  status: FlowStatus;
  data: FlowSentence | null;
}

export function useFlowSentence(
  ids: string[],
  at: number,
  /** The card that ships with the page: the first of the unfiltered list. */
  initial: FlowSentence | null
): {
  /** Id of the card navigated to; known before its sentence arrives. */
  id: string | null;
  /** The card on screen: the target once it is loaded, else the card before it. */
  shown: FlowSentence | null;
  /** Outcome of loading the target. */
  status: FlowStatus;
  retry: () => void;
} {
  const id = ids[at] ?? null;
  const [state, setState] = useState<LoadState>(() => ({
    id: initial?.sentence.id ?? null,
    status: initial ? "ready" : "loading",
    data: initial,
  }));
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!id) return;
    let live = true;
    // The card that ships with the page needs no fetch.
    if (id !== initial?.sentence.id) {
      fetchFlowSentence(id).then(
        (data) => {
          if (live) setState({ id, status: "ready", data });
        },
        () => {
          if (live) setState({ id, status: "error", data: null });
        }
      );
    }
    // The cards after this one, wrapping past the end of the list.
    const ahead: string[] = [];
    for (let k = 1; k <= PREFETCH_AHEAD && k < ids.length; k++) ahead.push(ids[(at + k) % ids.length]);
    prefetchFlowSentences(ahead);
    return () => {
      live = false;
    };
    // `ids` / `at` only pick the prefetch window; a re-run over a cached card costs no request.
  }, [id, ids, at, attempt]);

  // A card that is already in the cache (prefetched, or shipped with the page)
  // shows in this very render instead of one effect later.
  const cached = id === null ? undefined : id === initial?.sentence.id ? initial : peekFlowSentence(id);
  const settled = state.id === id ? state : null;
  const data = cached ?? (settled?.status === "ready" ? settled.data : null);

  const retry = useCallback(() => {
    setState({ id, status: "loading", data: null });
    setAttempt((n) => n + 1);
  }, [id]);

  return {
    id,
    // While the target loads, the card before it stays on screen; an error or a retry replaces it.
    shown: data ?? (settled ? null : state.data),
    status: data ? "ready" : (settled?.status ?? "loading"),
    retry,
  };
}
