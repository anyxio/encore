// Server-only, request-time access to the word index for the /api/word and
// /api/graph route handlers: index/words.json is read on first use and kept
// in memory for the life of the server process, keyed by lowercased headword
// (the browser looks words up by their lowercase form).

import { promises as fs } from "node:fs";
import path from "node:path";
import { INDEX_ROOT } from "./sentenceStore";
import type { WordEntry } from "./types";

const WORDS_FILE = path.join(INDEX_ROOT, "words.json");

let loaded: Promise<Map<string, WordEntry>> | null = null;

function readWords(): Promise<Map<string, WordEntry>> {
  return fs
    .readFile(/* turbopackIgnore: true */ WORDS_FILE, "utf8")
    .then((raw) => {
      const words = JSON.parse(raw) as Record<string, WordEntry>;
      // A Map, not a plain object: "constructor" and the like are real headwords.
      const byLower = new Map<string, WordEntry>();
      for (const [k, v] of Object.entries(words)) {
        if (v && typeof v === "object") byLower.set(k.toLowerCase(), v);
      }
      return byLower;
    })
    .catch((err: unknown) => {
      loaded = null; // a failed read must not poison later requests
      throw err;
    });
}

export function wordIndex(): Promise<Map<string, WordEntry>> {
  if (!loaded) loaded = readWords();
  return loaded;
}

/** Case-insensitive lookup; null for a headword the index does not have. */
export async function wordByHeadword(headword: string): Promise<WordEntry | null> {
  const index = await wordIndex().catch(() => null);
  return index?.get(headword.toLowerCase()) ?? null;
}
