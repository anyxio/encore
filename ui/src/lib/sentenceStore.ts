// Server-only, request-time access to the sentence index for the practice
// route handlers and the reading flow. Each domain file under
// index/sentences is read on first use and kept in memory for the life of
// the server process, so a view can pull one sentence at a time instead of
// shipping the whole library to the browser. INDEX_ROOT is also the root of
// the word index and the root clusters (wordStore.ts, clusterStore.ts).

import { promises as fs } from "node:fs";
import path from "node:path";
import type { StudyFilter } from "./filter";
import type { Pool } from "./practice/api";
import { clozeItems } from "./practice/cloze";
import type { PoolWord } from "./practice/cloze";
import { collocPuzzles } from "./practice/colloc";
import type { PracticeMode } from "./practice/modes";
import { alnum } from "./practice/morph";
import type { Sentence } from "./types";

/** Same default as lib/data.ts: index, i.e. ../index relative to ui (override: EN_INDEX_ROOT). */
export const INDEX_ROOT = process.env.EN_INDEX_ROOT ? path.resolve(process.env.EN_INDEX_ROOT) : path.join(process.cwd(), "..", "index");
const SENTENCES_DIR = path.join(INDEX_ROOT, "sentences");

interface DomainData {
  sentences: Sentence[];
  byId: Map<string, Sentence>;
}

const domains = new Map<string, Promise<DomainData>>();
let domainList: Promise<string[]> | null = null;

function remember<T>(map: Map<string, Promise<T>>, key: string, load: () => Promise<T>): Promise<T> {
  let pending = map.get(key);
  if (!pending) {
    pending = load().catch((err: unknown) => {
      map.delete(key); // a failed read must not poison later requests
      throw err;
    });
    map.set(key, pending);
  }
  return pending;
}

async function readDomain(domain: string): Promise<DomainData> {
  const raw = await fs.readFile(/* turbopackIgnore: true */ path.join(SENTENCES_DIR, `${domain}.json`), "utf8");
  const sentences = (JSON.parse(raw) as { sentences?: Sentence[] }).sentences ?? [];
  return { sentences, byId: new Map(sentences.map((s) => [s.id, s])) };
}

function domainData(domain: string): Promise<DomainData> {
  return remember(domains, domain, () => readDomain(domain));
}

/** Domains that have an index file, in alphabetical order. */
function listDomains(): Promise<string[]> {
  if (!domainList) {
    domainList = fs
      .readdir(/* turbopackIgnore: true */ SENTENCES_DIR)
      .then((names) => names.filter((n) => /^[a-z]+\.json$/.test(n) && n !== "all.json").map((n) => n.slice(0, -5)).sort())
      .catch((err: unknown) => {
        domainList = null;
        throw err;
      });
  }
  return domainList;
}

/** "ai-0007" -> "ai"; null for anything that is not a sentence id. */
export function domainOf(id: string): string | null {
  return /^([a-z]+)-\d{4}$/.exec(id)?.[1] ?? null;
}

export async function sentenceById(id: string): Promise<Sentence | null> {
  const domain = domainOf(id);
  if (!domain) return null;
  const data = await domainData(domain).catch(() => null);
  return data?.byId.get(id) ?? null;
}

/** Whether the mode can build an item from the sentence at all. */
function usable(mode: PracticeMode, s: Sentence): boolean {
  if (!s.en || !s.zh) return false;
  if (mode === "cloze") return clozeItems(s).length > 0;
  if (mode === "collocation") return collocPuzzles(s).length > 0;
  return true; // listen and dictation degrade to text-only when audio is missing
}

const usableCache = new Map<string, Promise<Sentence[]>>();

function usableSentences(mode: PracticeMode, domain: string): Promise<Sentence[]> {
  return remember(usableCache, `${mode}:${domain}`, async () => (await domainData(domain)).sentences.filter((s) => usable(mode, s)));
}

/** Sentence ids of the filter that the mode can use (the only list a page needs up front). */
export async function idsFor(mode: PracticeMode, f: StudyFilter): Promise<string[]> {
  const names = f.domain === "all" ? await listDomains() : [f.domain];
  const lists = await Promise.all(names.map((d) => usableSentences(mode, d).catch(() => [] as Sentence[])));
  const out: string[] = [];
  for (const list of lists) {
    for (const s of list) {
      if ((f.level === "all" || s.level === f.level) && (f.diff === "all" || s.difficulty === f.diff)) out.push(s.id);
    }
  }
  return out;
}

const pools = new Map<string, Promise<Pool>>();

/** Distractor material of a domain: its teaching words and its collocation phrases. */
export function poolOf(domain: string): Promise<Pool> {
  return remember(pools, domain, async () => {
    const { sentences } = await domainData(domain);
    const words = new Map<string, PoolWord>();
    const collocations = new Set<string>();
    for (const s of sentences) {
      for (const w of s.words ?? []) {
        const key = alnum(w.w);
        if (key && !words.has(key)) words.set(key, { w: w.w, pos: w.pos, level: w.level });
      }
      for (const c of s.collocations ?? []) if (c.c) collocations.add(c.c);
    }
    return { domain, words: [...words.values()], collocations: [...collocations] };
  });
}
