// Client-side access to the practice route handlers, with a small in-memory
// cache: coming back to a sentence, a filter or a domain never refetches.

import type { StudyFilter } from "@/lib/filter";
import type { Sentence } from "@/lib/types";
import type { PoolWord } from "./cloze";
import type { PracticeMode } from "./modes";

/** Teaching words and collocation phrases of one domain (distractor material). */
export interface Pool {
  domain: string;
  words: PoolWord[];
  collocations: string[];
}

const sentences = new Map<string, Promise<Sentence>>();
const pools = new Map<string, Promise<Pool>>();
const idLists = new Map<string, Promise<string[]>>();
/** A long session plus prefetching stays well below this; the cap only bounds memory. */
const SENTENCE_CACHE_MAX = 300;

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GET ${url} 返回 ${res.status}`);
  return (await res.json()) as T;
}

/** Remember the promise; a failure is forgotten so that a retry can try again. */
function cached<T>(map: Map<string, Promise<T>>, key: string, load: () => Promise<T>): Promise<T> {
  let pending = map.get(key);
  if (!pending) {
    pending = load().catch((err: unknown) => {
      map.delete(key);
      throw err;
    });
    map.set(key, pending);
  }
  return pending;
}

export function fetchSentence(id: string): Promise<Sentence> {
  if (sentences.size >= SENTENCE_CACHE_MAX) sentences.clear();
  return cached(sentences, id, async () => (await getJson<{ sentence: Sentence }>(`/api/sentence/${encodeURIComponent(id)}`)).sentence);
}

/** Ids usable for the mode under the current domain / level / difficulty filter. */
export function fetchIds(mode: PracticeMode, f: StudyFilter): Promise<string[]> {
  const qs = new URLSearchParams({ mode, domain: f.domain, level: f.level, diff: f.diff });
  return cached(idLists, qs.toString(), async () => (await getJson<{ ids: string[] }>(`/api/practice/ids?${qs}`)).ids);
}

export function fetchPool(domain: string): Promise<Pool> {
  return cached(pools, domain, () => getJson<Pool>(`/api/practice/pool?domain=${encodeURIComponent(domain)}`));
}

/** "ai-0007" -> "ai": the domain of a sentence is knowable before it is fetched. */
export function domainOfId(id: string): string | null {
  return /^([a-z]+)-\d{4}$/.exec(id)?.[1] ?? null;
}

export const EMPTY_POOL: Pool = { domain: "", words: [], collocations: [] };
