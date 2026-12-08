"use client";

// Shared domain / level / difficulty filter. The URL query is the source of
// truth (see lib/filter.ts): it is read once on mount and whenever the filter
// bar, another tab of the same page, or back/forward changes it.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_FILTER, FILTER_EVENT, isDefaultFilter, normalizeFilter, readFilter, serializeFilter, writeFilter } from "@/lib/filter";
import type { StudyFilter } from "@/lib/filter";

export interface StudyFilterHandle extends StudyFilter {
  /** Query string carrying the active filter; append to links to keep it across modes. */
  qs: string;
  /** True when any part of the filter narrows the list. */
  active: boolean;
  set: (patch: Partial<StudyFilter>) => void;
}

export function useStudyFilter(): StudyFilterHandle {
  const [filter, setFilter] = useState<StudyFilter>(DEFAULT_FILTER);
  const latest = useRef<StudyFilter>(DEFAULT_FILTER);

  const apply = useCallback((next: StudyFilter) => {
    latest.current = next;
    setFilter(next);
  }, []);

  useEffect(() => {
    const sync = () => apply(readFilter());
    sync();
    window.addEventListener(FILTER_EVENT, sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener(FILTER_EVENT, sync);
      window.removeEventListener("popstate", sync);
    };
  }, [apply]);

  const set = useCallback(
    (patch: Partial<StudyFilter>) => {
      const next = normalizeFilter({ ...latest.current, ...patch });
      writeFilter(next);
      apply(next);
    },
    [apply]
  );

  const { domain, level, diff } = filter;
  const qs = serializeFilter(filter);
  const active = !isDefaultFilter(filter);
  return useMemo(() => ({ domain, level, diff, qs, active, set }), [domain, level, diff, qs, active, set]);
}
