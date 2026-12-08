"use client";

// Data hooks of the practice modes: one sentence by id, the usable ids of a
// filter, the distractor pool of a domain. Each keeps its own copy of what the
// fetchers cache, so a refetch on the wire is always a cache hit in memory.

import { useCallback, useEffect, useState } from "react";
import { parseFilter, serializeFilter } from "@/lib/filter";
import type { StudyFilter } from "@/lib/filter";
import { EMPTY_POOL, fetchIds, fetchPool, fetchSentence } from "@/lib/practice/api";
import type { Pool } from "@/lib/practice/api";
import type { PracticeMode } from "@/lib/practice/modes";
import type { Sentence } from "@/lib/types";

export type LoadStatus = "loading" | "ready" | "error";

/** Runs `load` whenever `key` changes; a result is only accepted for the key that requested it. */
function useLoad<T>(key: string, load: () => Promise<T>): { status: LoadStatus; data: T | null; retry: () => void } {
  const [state, setState] = useState<{ key: string; status: LoadStatus; data: T | null }>({ key, status: "loading", data: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    load().then(
      (data) => {
        if (live) setState({ key, status: "ready", data });
      },
      () => {
        if (live) setState({ key, status: "error", data: null });
      }
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return state.key === key ? { status: state.status, data: state.data, retry } : { status: "loading", data: null, retry };
}

export function useSentence(id: string | undefined): { status: LoadStatus; sentence: Sentence | null; retry: () => void } {
  const { status, data, retry } = useLoad<Sentence>(`s:${id ?? ""}`, () => fetchSentence(id as string));
  return { status, sentence: data, retry };
}

/** Ids of the filter that the mode can use. */
export function usePracticeIds(mode: PracticeMode, filter: StudyFilter): { status: LoadStatus; ids: string[]; retry: () => void } {
  const qs = serializeFilter(filter);
  const { status, data, retry } = useLoad<string[]>(`ids:${mode}?${qs}`, () => fetchIds(mode, parseFilter(qs)));
  return { status, ids: data ?? [], retry };
}

/** Distractor pool of a domain; pass undefined to switch the request off. */
export function usePracticePool(domain: string | null | undefined): { status: LoadStatus; pool: Pool | null } {
  const on = Boolean(domain);
  const { status, data } = useLoad<Pool>(`pool:${domain ?? ""}`, () => (on ? fetchPool(domain as string) : Promise.resolve(EMPTY_POOL)));
  return { status, pool: data };
}
