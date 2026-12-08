// Irregular verb and plural forms for the practice modes' inflection model
// (see morph.ts). "base:past|participle|-s|-ing"; "=" means "same as the base".
// Only the verbs that occur in everyday and business English are listed; a
// prefixed verb is looked up through its stem (overcome -> come).

interface Irregular {
  p: string;
  t: string;
  s?: string;
  g?: string;
}

const IRREG_SRC =
  "be:was|been|is|being;have:had|had|has;do:did|done|does;say:said|said|says;go:went|gone|goes;get:got|gotten;make:made;know:knew|known;" +
  "think:thought;take:took|taken;see:saw|seen;come:came|come;find:found;give:gave|given;tell:told;feel:felt;become:became|become;" +
  "leave:left;put:=;mean:meant;keep:kept;let:=;begin:began|begun|begins|beginning;show:showed|shown;hear:heard;run:ran|run|runs|running;" +
  "bring:brought;drive:drove|driven;win:won|won|wins|winning;sit:sat;lose:lost;pay:paid;meet:met;set:=;lead:led;understand:understood;" +
  "speak:spoke|spoken;read:=;spend:spent;grow:grew|grown;buy:bought;send:sent;build:built;fall:fell|fallen;cut:=;eat:ate|eaten;sell:sold;" +
  "break:broke|broken;hit:=;catch:caught;draw:drew|drawn;choose:chose|chosen;stand:stood;deal:dealt;seek:sought;hold:held;sleep:slept;" +
  "wear:wore|worn;write:wrote|written;shut:=;shrink:shrank|shrunk;strike:struck|struck;freeze:froze|frozen;steal:stole|stolen;stick:stuck;" +
  "swing:swung;wind:wound|wound;forget:forgot|forgotten;ride:rode|ridden;hide:hid|hidden;bite:bit|bitten;feed:fed;shoot:shot;lend:lent;" +
  "bet:=;burst:=;cast:=;cost:=;spread:=;hurt:=;ring:rang|rung;sing:sang|sung;sink:sank|sunk;swim:swam|swum;drink:drank|drunk;" +
  "fly:flew|flown|flies;blow:blew|blown;throw:threw|thrown;wake:woke|woken;lie:lay|lain|lies|lying;lay:laid;dig:dug;fight:fought;" +
  "teach:taught;sweep:swept;hang:hung|hung;bend:bent;bleed:bled;breed:bred;spin:spun|spun;spring:sprang|sprung;split:=;quit:=;" +
  "upset:=;withdraw:withdrew|withdrawn;overcome:overcame|overcome;undertake:undertook|undertaken;undergo:underwent|undergone;" +
  "uphold:upheld;overhear:overheard;redo:redid|redone;rebuild:rebuilt|rebuilt;reset:=;rerun:reran|rerun;output:=;offset:=;input:=;" +
  "prove:proved|proven|proves;bind:bound|bound;forsake:forsook|forsaken;overrun:overran|overrun;sting:stung|stung;string:strung|strung;" +
  "swear:swore|sworn;tear:tore|torn;weave:wove|woven;shave:shaved|shaven;sew:sewed|sewn;sow:sowed|sown;swell:swelled|swollen";

const IRREG: Record<string, Irregular> = {};
for (const entry of IRREG_SRC.split(";")) {
  const at = entry.indexOf(":");
  if (at < 0) continue;
  const base = entry.slice(0, at);
  // "base:past|participle|-s|-ing"; a missing participle equals the past.
  const [p, t0, s, g] = entry.slice(at + 1).split("|");
  const past = p === "=" ? base : p;
  const t = t0 === undefined ? past : t0 === "=" ? base : t0;
  IRREG[base] = { p: past, t, s, g };
}

export const PREFIXES = ["over", "under", "out", "with", "counter", "re", "mis", "fore", "inter", "dis", "pre", "un", "off", "up", "cross"];

const PLURALS: Record<string, string> = {
  man: "men",
  woman: "women",
  person: "people",
  child: "children",
  foot: "feet",
  tooth: "teeth",
  mouse: "mice",
  goose: "geese",
  ox: "oxen",
};

/** Irregular forms of a verb keyed by p / t / s / g, prefixes kept: overcoming -> overcame. */
export function irregularForms(lemma: string): Record<string, string> {
  const direct = IRREG[lemma];
  let base = direct;
  let prefix = "";
  if (!direct) {
    for (const pre of PREFIXES) {
      if (lemma.length > pre.length + 2 && lemma.startsWith(pre) && IRREG[lemma.slice(pre.length)]) {
        base = IRREG[lemma.slice(pre.length)];
        prefix = pre;
        break;
      }
    }
  }
  const out: Record<string, string> = {};
  if (base) for (const k of ["p", "t", "s", "g"] as const) if (base[k]) out[k] = prefix + base[k];
  return out;
}

export function irregularPlural(lemma: string): string | undefined {
  return PLURALS[lemma];
}
