// Shared study filter (domain / CEFR level / i+n difficulty) for all study modes.
// Pure helpers only: the URL is the single source of truth, so the filter
// survives navigation between modes and can be bookmarked. React glue lives in
// hooks/useStudyFilter.

import { DIFFICULTIES, DIFF_ZH, LEVELS } from "./types";
import type { Difficulty, Level } from "./types";

export interface StudyFilter {
  domain: string; // "all" or a domain key such as "ai"
  level: Level | "all";
  diff: Difficulty | "all";
}

export const DEFAULT_FILTER: StudyFilter = { domain: "all", level: "all", diff: "all" };

export const DIFF_OPTIONS = DIFFICULTIES.map((d) => ({ value: d, label: DIFF_ZH[d] }));
export const LEVEL_OPTIONS = LEVELS.map((l) => ({ value: l, label: l }));

/** Custom event fired on window after the filter query string changes. */
export const FILTER_EVENT = "en:filter";

type Filterable = { domain: string; level: Level; difficulty: Difficulty };

/** Coerce arbitrary strings into a valid filter (unknown values fall back to "all"). */
export function normalizeFilter(raw: Partial<Record<keyof StudyFilter, string>>): StudyFilter {
  const domain = typeof raw.domain === "string" && /^[a-z]+$/.test(raw.domain) ? raw.domain : "all";
  const level = LEVELS.includes(raw.level as Level) ? (raw.level as Level) : "all";
  const diff = DIFFICULTIES.includes(raw.diff as Difficulty) ? (raw.diff as Difficulty) : "all";
  return { domain, level, diff };
}

export function parseFilter(search: string): StudyFilter {
  const p = new URLSearchParams(search);
  return normalizeFilter({ domain: p.get("domain") ?? undefined, level: p.get("level") ?? undefined, diff: p.get("diff") ?? undefined });
}

/** Query string carrying only the non-default parts; "" when the filter is empty. */
export function serializeFilter(f: StudyFilter): string {
  const p = new URLSearchParams();
  if (f.domain !== "all") p.set("domain", f.domain);
  if (f.level !== "all") p.set("level", f.level);
  if (f.diff !== "all") p.set("diff", f.diff);
  return p.toString();
}

export function isDefaultFilter(f: StudyFilter): boolean {
  return serializeFilter(f) === "";
}

/** Current filter from the browser URL (client only). */
export function readFilter(): StudyFilter {
  return parseFilter(typeof window === "undefined" ? "" : window.location.search);
}

/** Replace the URL query in place (no navigation, no history entry) and notify listeners. */
export function writeFilter(next: StudyFilter): void {
  const qs = serializeFilter(next);
  const url = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
  // null state: Next.js copies its own router state so useSearchParams stays in sync.
  window.history.replaceState(null, "", url);
  window.dispatchEvent(new Event(FILTER_EVENT));
}

/** URL for `href` that preserves the active filter across modes. */
export function withFilter(href: string, qs: string): string {
  return qs ? `${href}?${qs}` : href;
}

export function matchesFilter(item: Filterable, f: StudyFilter): boolean {
  return (f.domain === "all" || item.domain === f.domain) && (f.level === "all" || item.level === f.level) && (f.diff === "all" || item.difficulty === f.diff);
}

export function filterCards<T extends Filterable>(items: T[], f: StudyFilter): T[] {
  if (isDefaultFilter(f)) return items;
  return items.filter((s) => matchesFilter(s, f));
}
