// Client-side word lookups: one entry at a time through GET /api/word/
// <headword>, behind a small LRU so clicking a word again never refetches.
// Used by the word panel of the reading flow and by a clicked node of the
// graph. `null` is a headword the index does not have (404), remembered like a hit.

import type { Voice } from "./audio";
import { LruMap } from "./lru";
import type { WordEntry } from "./types";

/** What the route returns: the words.json entry and the voices its clip has. */
export interface WordLookup {
  entry: WordEntry;
  voices: Voice[];
}

/** A long reading session stays well below this; the cap only bounds memory. */
const WORD_CACHE_MAX = 500;

const words = new LruMap<string, WordLookup | null>(WORD_CACHE_MAX);
const pending = new Map<string, Promise<WordLookup | null>>();

/** The cached answer of an earlier lookup; undefined when still unknown. */
export function peekWord(headword: string): WordLookup | null | undefined {
  return words.get(headword.toLowerCase());
}

/** Case-insensitive, like the server lookup. A failure is forgotten so a retry can try again. */
export function fetchWord(headword: string): Promise<WordLookup | null> {
  const key = headword.toLowerCase();
  let job = pending.get(key);
  if (!job) {
    const hit = words.get(key);
    if (hit !== undefined) return Promise.resolve(hit);
    job = fetch(`/api/word/${encodeURIComponent(key)}`).then(async (res): Promise<WordLookup | null> => {
      const found = res.ok ? ((await res.json()) as WordLookup) : null;
      words.set(key, found);
      return found;
    });
    pending.set(key, job);
    const forget = () => {
      pending.delete(key);
    };
    job.then(forget, forget);
  }
  return job;
}
