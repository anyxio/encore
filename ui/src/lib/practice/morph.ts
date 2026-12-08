// Small English inflection model for the practice modes (isomorphic, pure):
// word tokens of a sentence, "is this surface form a form of that lemma?", and
// "inflect another lemma the same way". Regular rules plus the irregular table
// in irregular.ts — good enough to blank a word or to transplant an error onto
// the form that occurs in a sentence. Callers skip what it cannot do.

import { PREFIXES, irregularForms, irregularPlural } from "./irregular";

export interface WordTok {
  text: string;
  /** Character offsets into the source text. */
  start: number;
  end: number;
}

// Letters/digits, optional ' inside (it's, one's), optional - inside (fine-tuned).
const WORD_RE = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*(?:-[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*)*/gu;

export function wordToks(text: string): WordTok[] {
  const out: WordTok[] = [];
  for (const m of text.matchAll(WORD_RE)) out.push({ text: m[0], start: m.index ?? 0, end: (m.index ?? 0) + m[0].length });
  return out;
}

/** Lowercase with both apostrophes folded into '. */
export function lower(s: string): string {
  return s.toLowerCase().replace(/[’‘]/g, "'");
}

/** Lowercase letters and digits only: "Fine-Tuned" -> "finetuned". */
export function alnum(s: string): string {
  return lower(s).replace(/[^\p{L}\p{N}]/gu, "");
}

/** Hyphen-separated parts of a token: "state-of-the-art" -> 4 parts. */
export function parts(tok: string): string[] {
  return tok.split("-").filter(Boolean);
}

const isVowel = (c: string): boolean => "aeiou".includes(c);
const consY = (w: string): boolean => w.length >= 2 && w.endsWith("y") && !isVowel(w[w.length - 2]);

// ---- regular rules ----

export function addS(w: string): string {
  if (consY(w)) return `${w.slice(0, -1)}ies`;
  if (/(s|x|z|ch|sh)$/.test(w)) return `${w}es`;
  return `${w}s`;
}

/** Final consonant that doubles before -ed/-ing (stop -> stopp, overfit -> overfitt). */
function doubleStem(w: string): string | null {
  if (w.length < 3 || isVowel(w[w.length - 1]) || "wxy".includes(w[w.length - 1])) return null;
  // Stressed final syllable (a guess): a short root after a prefix (overfit, replan), vowel + l
  // (BrE: cancelled, labelled), or a known stressed body (refer, submit).
  const root = PREFIXES.reduce((r, p) => (r.length > p.length + 2 && r.startsWith(p) ? r.slice(p.length) : r), w);
  const short = root.length === 3 && isVowel(root[1]);
  const stressed = short || (w.endsWith("l") && isVowel(w[w.length - 2])) || /(fer|mit|cur|pel|gin)$/.test(w);
  return stressed ? w + w[w.length - 1] : null;
}

export function addEd(w: string): string {
  if (consY(w)) return `${w.slice(0, -1)}ied`;
  if (w.endsWith("e")) return `${w}d`;
  const d = doubleStem(w);
  return d ? `${d}ed` : `${w}ed`;
}

export function addIng(w: string): string {
  if (/ie$/.test(w)) return `${w.slice(0, -2)}ying`;
  if (w.endsWith("e") && !/[eiou]e$/.test(w)) return `${w.slice(0, -1)}ing`;
  const d = doubleStem(w);
  return d ? `${d}ing` : `${w}ing`;
}

export function addEr(w: string): string {
  if (consY(w)) return `${w.slice(0, -1)}ier`;
  return w.endsWith("e") ? `${w}r` : `${w}er`;
}

export function addEst(w: string): string {
  if (consY(w)) return `${w.slice(0, -1)}iest`;
  return w.endsWith("e") ? `${w}st` : `${w}est`;
}

export function addLy(w: string): string {
  if (consY(w)) return `${w.slice(0, -1)}ily`;
  if (/(ble|ple)$/.test(w)) return `${w.slice(0, -1)}y`;
  if (w.endsWith("ic")) return `${w}ally`;
  return `${w}ly`;
}

// ---- accept: which surface forms count as forms of a lemma ----

/** Every form the model can derive for a lemma, the lemma included. */
export function formsOf(lemma: string): Set<string> {
  const w = alnum(lemma);
  const out = new Set<string>([w]);
  for (const [a, b] of [
    [addEd(w), `${w}ed`],
    [addIng(w), `${w.replace(/e$/, "")}ing`],
    [addEr(w), `${w}er`],
    [addEst(w), `${w}est`],
  ]) {
    out.add(a);
    out.add(b);
  }
  out.add(addS(w));
  out.add(addLy(w));
  if (irregularPlural(w)) out.add(irregularPlural(w) as string);
  if (/(is|us|um|on)$/.test(w) && w.length > 4) out.add(`${w.slice(0, -2)}${w.endsWith("is") ? "es" : "a"}`);
  if (/(f|fe)$/.test(w) && w.length > 3) out.add(w.endsWith("fe") ? `${w.slice(0, -2)}ves` : `${w.slice(0, -1)}ves`);
  for (const f of Object.values(irregularForms(w))) out.add(f);
  return out;
}

/** Stripped-back stems of a surface form, the last-resort match. */
function stems(x: string): Set<string> {
  const out = new Set<string>();
  for (const suf of ["ies", "ied", "ing", "ed", "est", "er", "es", "ly", "s", "d"]) {
    if (x.length > suf.length + 2 && x.endsWith(suf)) {
      const cut = x.slice(0, -suf.length);
      out.add(cut);
      out.add(cut.replace(/i$/, "y"));
      out.add(`${cut}e`);
      out.add(cut.replace(/(.)\1$/, "$1"));
    }
  }
  return out;
}

export type Form = "base" | "s" | "past" | "pp" | "ed" | "ing" | "er" | "est" | "ly";

/** True when `surface` is a form (or a spelling twin) of `lemma`. */
export function isFormOf(surface: string, lemma: string): boolean {
  const a = alnum(surface);
  const l = alnum(lemma);
  if (!a || !l) return a === l;
  if (a === l || formsOf(l).has(a)) return true;
  const sp = (v: string) => v.replace(/our/g, "or").replace(/ise/g, "ize").replace(/isation/g, "ization").replace(/yse/g, "yze");
  if (sp(a) === sp(l)) return true;
  return l.length >= 3 && stems(a).has(l);
}

export function sameWord(a: string, b: string): boolean {
  return isFormOf(a, b) || isFormOf(b, a);
}

/** Which form of `lemma` the surface is; null when unrelated. */
export function formOf(surface: string, lemma: string): Form | null {
  const a = alnum(surface);
  const l = alnum(lemma);
  if (a === l) return "base";
  const irr = irregularForms(l);
  if (irr.p === a) return "past";
  if (irr.t === a) return "pp";
  if (irr.s === a || irregularPlural(l) === a || addS(l) === a) return "s";
  if (addEd(l) === a || `${l}ed` === a) return "ed";
  if (addIng(l) === a || `${l.replace(/e$/, "")}ing` === a) return "ing";
  if (addEr(l) === a || `${l}er` === a) return "er";
  if (addEst(l) === a || `${l}est` === a) return "est";
  if (addLy(l) === a) return "ly";
  return isFormOf(a, l) ? "ed" : null;
}

/** Put another lemma into a form (verb -> verb, noun -> noun). */
export function inflect(lemma: string, form: Form): string {
  const w = alnum(lemma);
  const irr = irregularForms(w);
  switch (form) {
    case "base":
      return w;
    case "s":
      return irregularPlural(w) ?? irr.s ?? addS(w);
    case "ing":
      return irr.g ?? addIng(w);
    case "past":
      return irr.p ?? addEd(w);
    case "pp":
    case "ed":
      return irr.t ?? addEd(w);
    case "er":
      return addEr(w);
    case "est":
      return addEst(w);
    case "ly":
      return addLy(w);
  }
}

/** `wrong` inflected the way `surface` is a form of `lemma`; null when unrelated. */
export function inflectLike(wrong: string, lemma: string, surface: string): string | null {
  const form = formOf(surface, lemma);
  return form ? inflect(wrong, form) : null;
}
