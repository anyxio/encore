// Types mirroring schema/*.json and index/*.json structures.

export type Register = "spoken" | "neutral" | "formal";
export type Level = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export type Difficulty = "i+1" | "i+2" | "i+3";
export type Category = "tech" | "life" | "work" | "media" | "world" | "core";

/** A word as embedded inside a sentence (schema: sentence.schema.json). */
export interface SentenceWord {
  w: string;
  pos?: string;
  ipa: string;
  rank?: number;
  root: string;
  rootKey?: string;
  zh: string;
  family?: string[];
  level?: Level;
}

export interface Sentence {
  id: string;
  category: Category;
  domain: string;
  tags?: string[];
  scenario: string;
  register: Register;
  level: Level;
  difficulty: Difficulty;
  en: string;
  zh: string;
  tense: { primary: string; secondary?: string[]; note?: string };
  patterns: string[];
  words: SentenceWord[];
  collocations?: { c: string; zh: string; note?: string }[];
  chunks?: { c: string; zh: string }[];
  pragmatics?: string;
}

/** An entry of words.json (keyed by headword). */
export interface WordEntry extends SentenceWord {
  domains?: string[];
  sentenceIds?: string[];
}

export interface RootCluster {
  rootKey: string;
  size: number;
  words: string[];
}

export interface RootClusters {
  clusters: RootCluster[];
}

/** GET /api/graph: the clusters plus the frequency rank of each word that has one (node size). */
export interface GraphData {
  clusters: RootCluster[];
  /** Lowercased cluster word -> rank; a word left out is unranked. */
  ranks: Record<string, number>;
}

export interface DomainInfo {
  zh: string;
  category: Category;
  target: number;
  current: number;
}

export interface Coverage {
  totals: {
    batches: number;
    sentences: number;
    wordFamilies: number;
    estimatedLemmas: number;
    phrases: number;
    rootClusters: number;
  };
  perDomain: Record<string, DomainInfo>;
  tenseMatrix: Record<string, { total: number; byDomain: Record<string, number> }>;
  patternCounts: Record<string, number>;
  levelDist: Record<string, number>;
  registerDist: Record<string, number>;
  diffDist: Record<string, number>;
  anchor: { anchorSize: number; covered: number; pct: number; topUncovered: string[] };
}

export const CATEGORY_ZH: Record<Category, string> = {
  tech: "科技",
  life: "生活",
  work: "职场",
  media: "媒体",
  world: "知识世界",
  core: "通用核心",
};

/** Display order of categories (sidebar / domain optgroups). */
export const CATEGORY_ORDER: Category[] = ["tech", "life", "work", "media", "world", "core"];

export const LEVELS: Level[] = ["A1", "A2", "B1", "B2", "C1", "C2"];
export const DIFFICULTIES: Difficulty[] = ["i+1", "i+2", "i+3"];
export const DIFF_ZH: Record<Difficulty, string> = {
  "i+1": "i+1 顺手",
  "i+2": "i+2 略挑战",
  "i+3": "i+3 攻坚",
};

/**
 * Slim sentence projection handed to study-mode pages (review, listen, …).
 * Full `Sentence` objects are only needed by the reading flow; the modes ship
 * this instead so 10k sentences stay a few MB instead of ~15MB.
 */
/** A domain as listed in the top filter (key, zh label, category). */
export interface DomainMeta {
  key: string;
  zh: string;
  category: Category;
}

export interface StudyCard {
  id: string;
  en: string;
  zh: string;
  domain: string;
  level: Level;
  difficulty: Difficulty;
}

export const REGISTER_ZH: Record<Register, string> = {
  spoken: "口语",
  neutral: "中性",
  formal: "正式",
};
