// Server-only data loaders (imported exclusively from server components).
// Reads index/*.json via fs at build time. Nothing is copied into ui/ —
// the knowledge base stays the single source. Request-time access for the
// route handlers lives in sentenceStore.ts / wordStore.ts / clusterStore.ts.
import { promises as fs } from "node:fs";
import path from "node:path";
import { CATEGORY_ORDER } from "./types";
import type { Category, Coverage, DomainMeta, Sentence, StudyCard } from "./types";

const INDEX_DIR = path.join(process.cwd(), "..", "index");

async function readJson<T>(rel: string): Promise<T> {
  const raw = await fs.readFile(path.join(INDEX_DIR, rel), "utf8");
  return JSON.parse(raw) as T;
}

/**
 * All sentences across domains (10,200 as of 2026-12). Read at build time for
 * the home page (compact id index + first card, lib/studyIndex) and the review
 * page (slim cards); the browser fetches one sentence at a time at runtime.
 */
export async function loadSentences(): Promise<Sentence[]> {
  const data = await readJson<{ sentences: Sentence[] }>("sentences/all.json");
  return data.sentences;
}

/** Slim projection for study modes: enough to filter, review and build audio paths. */
export function studyCardsFromSentences(sentences: Sentence[]): StudyCard[] {
  return sentences.map(({ id, en, zh, domain, level, difficulty }) => ({ id, en, zh, domain, level, difficulty }));
}

/** Coverage totals / progress / tense matrix / distributions. */
export async function loadCoverage(): Promise<Coverage> {
  return readJson<Coverage>("coverage.json");
}

export type { DomainMeta };

/** Domains that actually have sentences, derived at build time. */
export function domainsFromSentences(sentences: Sentence[]): DomainMeta[] {
  const map = new Map<string, DomainMeta>();
  for (const s of sentences) {
    if (!map.has(s.domain)) {
      map.set(s.domain, { key: s.domain, zh: s.domain, category: s.category });
    }
  }
  return [...map.values()];
}

/** Domains with zh names from coverage.json, ordered by category then key (filter dropdown). */
export function domainsFromCoverage(coverage: Coverage): DomainMeta[] {
  const rank = (c: string) => {
    const i = CATEGORY_ORDER.indexOf(c as Category);
    return i < 0 ? 99 : i;
  };
  return Object.entries(coverage.perDomain)
    .map(([key, info]) => ({ key, zh: info.zh, category: info.category }))
    .sort((a, b) => rank(a.category) - rank(b.category) || a.key.localeCompare(b.key));
}

/** domain key -> zh name, for the badges of the study modes. */
export function domainZhFromCoverage(coverage: Coverage): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, info] of Object.entries(coverage.perDomain)) out[key] = info.zh;
  return out;
}
