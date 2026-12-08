// Compact index of the reading flow: the sentence ids in library order plus
// the two filter facets of each one. It replaces the 10k full sentence objects
// the home page used to ship; a sentence is fetched only when it is shown
// (hooks/useFlowSentence). Isomorphic: built on the server (lib/data.ts),
// filtered in the browser.
import { isDefaultFilter } from "./filter";
import type { StudyFilter } from "./filter";
import type { Sentence } from "./types";

export interface StudyIndex {
  /** Sentence ids in library order — the order the cards are dealt in. */
  ids: string[];
  /** CEFR level per sentence, aligned with `ids`: two characters each ("B1"). */
  levels: string;
  /** i+n difficulty per sentence, aligned with `ids`: the digit after "i+" ("2"). */
  diffs: string;
}

/** Fixed width per sentence, whatever the source holds: a stray value never shifts the alignment. */
const pair = (v: string): string => v.slice(0, 2).padEnd(2, "?");
const digit = (v: string): string => v.slice(-1).padStart(1, "?");

export function studyIndexFromSentences(sentences: Sentence[]): StudyIndex {
  const ids: string[] = [];
  let levels = "";
  let diffs = "";
  for (const s of sentences) {
    ids.push(s.id);
    levels += pair(s.level ?? "");
    diffs += digit(s.difficulty ?? "");
  }
  return { ids, levels, diffs };
}

/** Same result as filterCards() over the full sentence list, as ids in library
 * order: the domain of a sentence is its id prefix (the convention
 * /api/sentence relies on too). */
export function filterStudyIndex(index: StudyIndex, f: StudyFilter): string[] {
  const { ids, levels, diffs } = index;
  if (isDefaultFilter(f)) return ids;

  const prefix = f.domain === "all" ? null : `${f.domain}-`;
  const diff = f.diff === "all" ? null : digit(f.diff);
  const out: string[] = [];
  for (let i = 0; i < ids.length; i++) {
    if (prefix && !ids[i].startsWith(prefix)) continue;
    if (f.level !== "all" && levels.slice(i * 2, i * 2 + 2) !== f.level) continue;
    if (diff && diffs[i] !== diff) continue;
    out.push(ids[i]);
  }
  return out;
}
