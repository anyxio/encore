"use client";

// Top filter shared by every study mode: domain (grouped by category), CEFR
// level and i+n difficulty. State lives in the URL (hooks/useStudyFilter), so
// it persists across modes and can be bookmarked or shared.
import { useEffect } from "react";
import { useStudyFilter } from "@/hooks/useStudyFilter";
import { DEFAULT_FILTER, DIFF_OPTIONS, LEVEL_OPTIONS } from "@/lib/filter";
import { CATEGORY_ZH } from "@/lib/types";
import type { Difficulty, DomainMeta, Level } from "@/lib/types";

export default function FilterBar({ domains }: { domains: DomainMeta[] }) {
  const f = useStudyFilter();

  // Domains arrive sorted by category: fold consecutive rows into optgroups.
  const groups: DomainMeta[][] = [];
  for (const d of domains) {
    const last = groups[groups.length - 1];
    if (last && last[0].category === d.category) last.push(d);
    else groups.push([d]);
  }

  // A ?domain= that is not in the index (stale link, renamed domain) resets.
  useEffect(() => {
    if (f.domain !== "all" && !domains.some((d) => d.key === f.domain)) f.set({ domain: "all" });
  }, [f.domain, f.set, domains]);

  return (
    <div className="filter-bar page-wrap" role="group" aria-label="筛选：领域、级别、难度">
      <label className="filter-field">
        <span>领域</span>
        <select className="chip" value={f.domain} onChange={(e) => f.set({ domain: e.target.value })}>
          <option value="all">全部领域</option>
          {groups.map((g) => (
            <optgroup key={g[0].category} label={CATEGORY_ZH[g[0].category] ?? g[0].category}>
              {g.map((d) => (
                <option key={d.key} value={d.key}>
                  {d.zh}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label className="filter-field">
        <span>级别</span>
        <select className="chip" value={f.level} onChange={(e) => f.set({ level: e.target.value as Level | "all" })}>
          <option value="all">全部级别</option>
          {LEVEL_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <label className="filter-field">
        <span>难度</span>
        <select className="chip" value={f.diff} onChange={(e) => f.set({ diff: e.target.value as Difficulty | "all" })}>
          <option value="all">全部难度</option>
          {DIFF_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      {f.active ? (
        <button className="chip" onClick={() => f.set(DEFAULT_FILTER)}>
          清除筛选
        </button>
      ) : null}
    </div>
  );
}
