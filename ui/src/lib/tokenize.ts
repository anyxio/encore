// Tokenize an English sentence and map surface tokens back to known headwords.

export interface Token {
  text: string;
  isWord: boolean;
  /** Matched headword (lowercase) from the sentence's annotated words, if any. */
  match?: string;
}

const SUFFIXES = ["s", "es", "ed", "ing", "d", "er", "ly"];

/** Try to map a surface token to one of the annotated headwords. */
export function matchHeadword(token: string, headwords: Set<string>): string | undefined {
  const t = token.toLowerCase().replace(/[’']/g, "");
  if (headwords.has(t)) return t;
  if (t.endsWith("'s") && headwords.has(t.slice(0, -2))) return t.slice(0, -2);
  // strip a suffix then retry (flatlines -> flatline, tuned -> tune)
  for (const suf of SUFFIXES) {
    if (t.length > suf.length + 2 && t.endsWith(suf)) {
      const stem = t.slice(0, -suf.length);
      if (headwords.has(stem)) return stem;
      if (stem.length >= 4 && headwords.has(stem + "e")) return stem + "e";
    }
  }
  // long-prefix agreement (e.g. validat~ing vs validation is rare; keep >=5)
  if (t.length >= 5) {
    for (const h of headwords) {
      if (h.length >= 5 && (h.startsWith(t.slice(0, 5)) || t.startsWith(h.slice(0, 5)))) {
        return h;
      }
    }
  }
  return undefined;
}

export function tokenizeSentence(en: string, headwords: Set<string>): Token[] {
  const parts = en.split(/([A-Za-z][A-Za-z'’-]*)/g);
  return parts
    .filter((p) => p !== "")
    .map((p) => {
      const isWord = /^[A-Za-z]/.test(p);
      return { text: p, isWord, match: isWord ? matchHeadword(p, headwords) : undefined };
    });
}
