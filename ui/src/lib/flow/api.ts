// Client-side data access of the reading flow (browser only). The page ships
// the sentence ids and the first card; every other card is fetched when it
// becomes the target, and the next few are prefetched so paging never waits.
// A card and its audio availability (HEAD probes, lib/audioProbe) are cached
// together in a small LRU.

import { voicesOf } from "../audio";
import type { Voice } from "../audio";
import { probeSentenceVoices } from "../audioProbe";
import { LruMap } from "../lru";
import { domainOfId } from "../practice/api";
import type { Sentence } from "../types";

/** A card on screen: the full sentence and the voices that can play it. */
export interface FlowSentence {
  sentence: Sentence;
  voices: Voice[];
}

/** Cards fetched ahead of the one on screen. */
export const PREFETCH_AHEAD = 3;
/** A long session plus prefetching stays well below this; the cap only bounds memory. */
const SENTENCE_CACHE_MAX = 300;

const sentences = new LruMap<string, FlowSentence>(SENTENCE_CACHE_MAX);
const pending = new Map<string, Promise<FlowSentence>>();

async function load(id: string): Promise<FlowSentence> {
  // The domain is the id prefix, so the probes run alongside the fetch.
  const [sentence, flags] = await Promise.all([
    fetch(`/api/sentence/${encodeURIComponent(id)}`).then(async (res) => {
      if (!res.ok) throw new Error(`GET /api/sentence/${id} 返回 ${res.status}`);
      return (await res.json()).sentence as Sentence;
    }),
    probeSentenceVoices(id, domainOfId(id) ?? ""),
  ]);
  return { sentence, voices: voicesOf(flags) };
}

/** The cached card; undefined when it was never loaded. */
export function peekFlowSentence(id: string): FlowSentence | undefined {
  return sentences.get(id);
}

export function fetchFlowSentence(id: string): Promise<FlowSentence> {
  let job = pending.get(id);
  if (!job) {
    const hit = sentences.get(id);
    if (hit !== undefined) return Promise.resolve(hit);
    job = load(id).then((card) => {
      sentences.set(id, card);
      return card;
    });
    pending.set(id, job);
    const forget = () => {
      pending.delete(id);
    };
    job.then(forget, forget); // a failure is forgotten so that a retry can try again
  }
  return job;
}

/** Warm the cache; a card that fails to load is simply not cached. */
export function prefetchFlowSentences(ids: string[]): void {
  for (const id of ids) {
    fetchFlowSentence(id).catch(() => {});
  }
}
