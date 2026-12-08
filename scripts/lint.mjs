#!/usr/bin/env node
// scripts/lint.mjs — 补充核验
//   1. 幽灵词条：教学词并未出现在句文中
//   2. 半幽灵：多词或连字符词条在句中只出现一部分（如词条 pop quiz，句中只有 quiz）
//   3. 拼接词头：把句子片段用连字符拼成的词头，句中并无这个整体（如 bursar-office、deliver-the-news）
//   4. 依赖近似：词条只靠「前几个字母相同」才被判定为在句中（如 baptize 对句中的 baptism）。
//      漏报的真幽灵都藏在这里，需要人工逐条复核
//   5. 不连续词头：多词词条的各个词都在句中，却没有按顺序连在一起（如词头 family CFO，
//      句中是 Every family has a CFO）。含短语动词插入宾语造成的误报，需人工复核
//   6. 嵌套词条：同一句里一个教学词是另一个的子串
//   7. 屈折词头：词头是屈折或复数形式，而原形也在词头表中（被重复计为两个词族；含误报）
//   8. 音标错位：发音与拼写一致的开头字母却配了别的主音（多为词头换了、音标没换；含少量误报）
//   9. 英式元音 ɒ：美音多数为 ɑ，少数（如 austerity）为 ɔː，需逐词查证
// 判定容错：重音字母归一、保留数字、占位符（sb / sth / one's 等）视为命中、所有格与句点剥离、
//          常见屈折与不规则动词、辅音双写、连字符复合词按组成部分核对。
// 用法：node scripts/lint.mjs            打印汇总（只读）
//       node scripts/lint.mjs <domain>   另列出该领域的明细（只读）
//       node scripts/lint.mjs --list     另把各类清单按领域写入 audit/
//                                          （代理运行期间不要加 --list，会重写它们正在使用的清单）
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const EN = dirname(dirname(fileURLToPath(import.meta.url)))
const DATA = join(EN, 'data', 'batches')
const AUD = join(EN, 'audit')
const arg = process.argv[2]
// 重音字母归一；ł、ø、æ 这类不分解的字母单独映射
const DIAC = { 'ł': 'l', 'ø': 'o', 'đ': 'd', 'æ': 'ae', 'œ': 'oe', 'ß': 'ss', 'ð': 'd', 'þ': 't', 'ħ': 'h', 'ı': 'i', 'ŋ': 'n' }
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[łøđæœßðþħıŋ]/g, c => DIAC[c]).replace(/[–—]/g, '-')
// 剥离所有格、句点，以及紧贴词的引号（'breaking'、'granted'）
const cleanTok = t => t.replace(/['’]s$/, '').replace(/\.+$/, '').replace(/^['’]+|['’]+$/g, '')
const tokensOf = en => (norm(en).replace(/[^a-z0-9'\s-]/g, ' ').replace(/\s+/g, ' ').trim() + ' ').split(' ').map(cleanTok)
const PLACEHOLDER = /^(one|oneself|sb|sth|somebody|something|someone|anyone|anything|everybody|everything|everyone)(?:['’]s)?$/
const IRR = {
  be: ['am', 'is', 'are', 'was', 'were', 'been', 'being'], do: ['does', 'did', 'done'], have: ['has', 'had'],
  go: ['goes', 'went', 'gone'], say: ['says', 'said'], get: ['gets', 'got', 'gotten'], make: ['makes', 'made'],
  know: ['knew', 'known'], think: ['thought'], take: ['takes', 'took', 'taken'], see: ['sees', 'saw', 'seen'],
  come: ['comes', 'came'], find: ['finds', 'found'], give: ['gives', 'gave', 'given'], tell: ['told'], feel: ['felt'],
  leave: ['leaves', 'left'], put: ['puts'], mean: ['meant'], keep: ['kept'], begin: ['began', 'begun'], spend: ['spent'],
  grow: ['grew', 'grown'], win: ['wins', 'won'], write: ['writes', 'wrote', 'written'], sit: ['sat'], stand: ['stood'],
  lose: ['lost'], pay: ['paid'], meet: ['met'], fall: ['fell', 'fallen'], speak: ['spoke', 'spoken'], read: ['reads'],
  buy: ['buys', 'bought'], sell: ['sold'], send: ['sent'], build: ['built'], cut: ['cuts'], teach: ['taught'],
  wake: ['woke', 'woken'], sing: ['sang', 'sung'], drink: ['drank', 'drunk'], swim: ['swam', 'swum'], run: ['runs', 'ran'],
  hold: ['held'], bring: ['brings', 'brought'], catch: ['catches', 'caught'], seek: ['sought'], fight: ['fought'],
  feed: ['fed'], flee: ['fled'], swing: ['swung'], dig: ['dug'], hang: ['hung'], lay: ['laid'], lead: ['led'],
  light: ['lit'], shoot: ['shot'], slide: ['slid'], spin: ['spun'], stick: ['stuck'], strike: ['struck'], wind: ['wound'],
  bite: ['bit', 'bitten'], blow: ['blew', 'blown'], break: ['broke', 'broken'], choose: ['chose', 'chosen'],
  drive: ['drove', 'driven'], eat: ['ate', 'eaten'], fly: ['flies', 'flew', 'flown'], forget: ['forgot', 'forgotten'],
  freeze: ['froze', 'frozen'], hide: ['hid', 'hidden'], ride: ['rode', 'ridden'], rise: ['rose', 'risen'],
  sink: ['sank', 'sunk'], spring: ['sprang', 'sprung'], steal: ['stole', 'stolen'], swear: ['swore', 'sworn'],
  tear: ['tore', 'torn'], throw: ['threw', 'thrown'], wear: ['wore', 'worn'], sleep: ['slept'], sweep: ['swept'], weep: ['wept'],
  lie: ['lay', 'lain'], draw: ['drew', 'drawn'], ring: ['rang', 'rung'], shrink: ['shrank', 'shrunk'],
  hit: ['hits'], set: ['sets'], shut: ['shuts'], cost: ['costs'], hurt: ['hurts'], let: ['lets'], beat: ['beats'], bet: ['bets'], burst: ['bursts'],
  goose: ['geese'], mouse: ['mice'], child: ['children'], man: ['men'], woman: ['women'], foot: ['feet'], tooth: ['teeth'], person: ['people'],
  hear: ['heard'], creep: ['crept'], grind: ['ground'], lend: ['lent'], bend: ['bent'], bind: ['bound'], bleed: ['bled'], deal: ['dealt'],
  mistake: ['mistook', 'mistaken'], become: ['became'], outrun: ['outran'], cling: ['clung'], shine: ['shone'], kneel: ['knelt'], tread: ['trod'],
  spill: ['spilt'], breed: ['bred'], spell: ['spelt', 'spelled'], strew: ['strewn'], leap: ['leapt'], lean: ['leant'], dream: ['dreamt', 'dreamed'],
  spoil: ['spoilt'], sting: ['stung'], wring: ['wrung'], sow: ['sown'], shave: ['shaven'], slay: ['slew', 'slain'], seek: ['sought', 'sought'],
  overcome: ['overcame', 'overcome'], undertake: ['undertook', 'undertaken'], mislead: ['misled'], rewind: ['rewound'],
  mislay: ['mislaid'], forsake: ['forsook', 'forsaken'], waylay: ['waylaid'],
}
// 两段式短语动词中间插宾语（put us up、talk sb out of sth）：两段都按顺序严格出现、间隔不超过 4 个词，就不算不连续
const nearPair = (fine, sub) => {
  const a = strictForms(cleanTok(fine[0])), b = strictForms(cleanTok(fine[1]))
  for (let i = 0; i < sub.length; i++) {
    if (!a.has(sub[i])) continue
    for (let j = i + 1; j < Math.min(sub.length, i + 5); j++) if (b.has(sub[j])) return true
  }
  return false
}
const strictForms = part => {
  const last = part[part.length - 1]
  const set = new Set([part, part + 's', part + 'es', part + 'd', part + 'ed', part + 'ing', part.replace(/e$/, 'ing'),
    part.replace(/y$/, 'ies'), part.replace(/y$/, 'ied'),
    // 比较级与最高级（词头是原形、句中是 cheaper / fastest / crunchiest）
    part + 'r', part + 'st', part + 'er', part + 'est', part.replace(/y$/, 'ier'), part.replace(/y$/, 'iest'),
    part + last + 'ing', part + last + 'ed', part + last + 'er', part + last + 'est'])
  // 不规则动词表：必须用 hasOwn 取值，否则词头为 constructor 等时会撞上原型链
  if (Object.hasOwn(IRR, part)) for (const f of IRR[part]) set.add(f)
  return set
}
const looseStem = part => part.slice(0, Math.min(part.length, part.length >= 5 ? 5 : 4))
const hitStrict = (part0, tokens, sub) => {
  if (PLACEHOLDER.test(part0)) return true
  const part = cleanTok(part0)   // 词头一侧也剥离所有格，使 Occam's razor 能对应句中的 Occam's razor
  const s = strictForms(part)
  return tokens.some(t => s.has(t)) || sub.some(t => s.has(t))
}
const hitLoose = (part0, tokens, sub) => hitStrict(part0, tokens, sub) ||
  (part0.length >= 4 && (tokens.some(t => t.startsWith(looseStem(cleanTok(part0)))) || sub.some(t => t.startsWith(looseStem(cleanTok(part0))))))
// 各成分是否在句中按顺序连续出现（占位符可匹配任意词；冠词 a、an、the 可互换）
const ART = new Set(['a', 'an', 'the'])
const contiguous = (parts, sub) => {
  for (let i = 0; i + parts.length <= sub.length; i++) {
    let ok = true
    for (let j = 0; j < parts.length; j++) {
      const p = parts[j]
      if (PLACEHOLDER.test(p)) continue
      if (ART.has(p)) { if (!ART.has(sub[i + j])) { ok = false; break } continue }
      if (!strictForms(cleanTok(p)).has(sub[i + j])) { ok = false; break }
    }
    if (ok) return true
  }
  return false
}

const heads = new Map(), nested = [], ghost = [], half = [], joined = [], loose = [], discont = [], ipaMismatch = [], brit = []
const STABLE = { b: 'b', d: 'd', f: 'f', j: 'dʒ', k: 'k', l: 'l', m: 'm', n: 'n', p: 'p', q: 'k', r: 'r', t: 't', v: 'v', y: 'j', z: 'z' }
const SKIP2 = /^(kn|gn|pn|ps|pt|th|ph|ts|dj|tch|sch|rh|mn)/
for (const f of readdirSync(DATA).filter(x => x.endsWith('.jsonl')).sort()) for (const l of readFileSync(join(DATA, f), 'utf8').split('\n')) {
  if (!l.trim()) continue
  let o; try { o = JSON.parse(l) } catch { continue }
  const enNorm = norm(o.en || '')
  const tokens = tokensOf(o.en || '')
  const sub = tokens.flatMap(t => t.split('-')).filter(Boolean)
  const ks = [...new Set((o.words || []).map(w => norm((w.w || '').trim())).filter(Boolean))]
  for (const k of ks) heads.set(k, (heads.get(k) || 0) + 1)
  for (const a of ks) for (const b of ks) if (a !== b && (' ' + b + ' ').includes(' ' + a + ' ')) nested.push({ domain: o.domain, id: o.id, text: `${a} ⊂ ${b}` })
  for (const w of o.words || []) {
    const k = norm((w.w || '').trim()); if (!k) continue
    const firstWord = k.split(/[\s-]/)[0], c0 = firstWord[0]
    if (STABLE[c0] && !SKIP2.test(firstWord) && w.ipa && w.w === w.w.toLowerCase()) {
      const ipa = w.ipa.replace(/^[/\sˈˌ]+/, '')
      const ph = ipa.startsWith('dʒ') || ipa.startsWith('tʃ') ? ipa.slice(0, 2) : ipa[0]
      if (ph !== STABLE[c0]) ipaMismatch.push({ domain: o.domain, id: o.id, w: w.w, ipa: w.ipa })
    }
    if (w.ipa && w.ipa.includes('ɒ')) brit.push({ domain: o.domain, id: o.id, w: w.w, ipa: w.ipa })
    if (k.includes('-') && !enNorm.includes(k) && !enNorm.includes(k.replace(/-/g, ' ')) && !enNorm.includes(k.replace(/-/g, ''))) {
      joined.push({ domain: o.domain, id: o.id, w: w.w })
    }
    // 词头按非字母数字切分：空格、连字符、斜杠、&、+、分号、逗号都算分隔（go/no-go、TL;DR、no recovery, no fee）
    const parts = k.split(/\s+/)
    const fine = k.split(/[^a-z0-9']+/).filter(Boolean)
    const allLoose = fine.every(p => hitLoose(p, tokens, sub))
    const allStrict = fine.every(p => hitStrict(p, tokens, sub))
    if (!allLoose) {
      const stem = (fine[0] || parts[0]).slice(0, 3)
      if (stem.length === 3 && !tokens.some(t => t.startsWith(stem)) && !sub.some(t => t.startsWith(stem))) {
        ghost.push({ domain: o.domain, id: o.id, w: w.w }); continue
      }
      const miss = fine.filter(p => !hitLoose(p, tokens, sub))
      if (fine.length >= 2 && miss.length && miss.length < fine.length) half.push({ domain: o.domain, id: o.id, w: w.w, missing: miss })
    } else {
      if (!allStrict) loose.push({ domain: o.domain, id: o.id, w: w.w, near: fine.filter(p => !hitStrict(p, tokens, sub)) })
      if (fine.length >= 2 && !contiguous(fine, sub) && !(fine.length === 2 && nearPair(fine, sub))) discont.push({ domain: o.domain, id: o.id, w: w.w })
    }
  }
}
const bases = k => {
  const out = []
  if (k.endsWith('ies')) out.push(k.slice(0, -3) + 'y')
  if (k.endsWith('ied')) out.push(k.slice(0, -3) + 'y')
  if (k.endsWith('ing')) { const s = k.slice(0, -3); out.push(s); if (s.length > 2 && s[s.length - 1] === s[s.length - 2]) out.push(s.slice(0, -1)) }
  if (k.endsWith('ed')) { const s = k.slice(0, -2); out.push(s); if (s.length > 2 && s[s.length - 1] === s[s.length - 2]) out.push(s.slice(0, -1)) }
  if (k.endsWith('es')) out.push(k.slice(0, -2))
  if (k.endsWith('s')) out.push(k.slice(0, -1))
  return out
}
const infl = [...heads.keys()].filter(k => k.length > 3 && !/\s/.test(k) && bases(k).some(b => b.length >= 2 && heads.has(b))).sort()
const fmt = arr => { const m = {}; for (const x of arr) m[x.domain] = (m[x.domain] || 0) + 1; return Object.entries(m).sort((a, b) => b[1] - a[1]).map(x => `${x[0]} ${x[1]}`).join('、') }

if (arg === '--json') {
  // 供 audit.mjs 使用：各类清单的机器可读输出，不打印汇总（audit 的幽灵词条以此为准）
  console.log(JSON.stringify({ ghost, half, joined, loose, discont, nested, ipa: ipaMismatch, brit }))
  process.exit(0)
}
console.log(`词头总数 ${heads.size}`)
console.log(`\n幽灵词条 ${ghost.length} 条：` + fmt(ghost))
console.log(`\n半幽灵（句中只出现一部分）${half.length} 条：` + fmt(half))
console.log(`\n拼接词头（连字符拼成、句中无此整体）${joined.length} 条：` + fmt(joined))
console.log(`\n依赖近似（仅前几个字母对上，需人工复核）${loose.length} 条：` + fmt(loose))
console.log(`\n不连续词头（各词都在句中但没连在一起，需人工复核）${discont.length} 条：` + fmt(discont))
const byDomNested = {}; for (const n of nested) byDomNested[n.domain] = (byDomNested[n.domain] || 0) + 1
console.log(`\n嵌套词条 ${nested.length} 处：` + Object.entries(byDomNested).sort((a, b) => b[1] - a[1]).map(x => `${x[0]} ${x[1]}`).join('、'))
console.log(`\n屈折词头（原形也在词头表中）疑似 ${infl.length} 条，占词头 ${(infl.length / heads.size * 100).toFixed(1)}%（含误报）`)
console.log(`\n音标错位 ${ipaMismatch.length} 条（含少量误报）：` + fmt(ipaMismatch))
console.log(`\n英式元音 ɒ ${brit.length} 条：` + fmt(brit))
if (arg && arg !== '--list') {
  const D = arg
  for (const g of ghost.filter(x => x.domain === D)) console.log(`  幽灵     ${g.id}: ${g.w}`)
  for (const h of half.filter(x => x.domain === D)) console.log(`  半幽灵   ${h.id}: ${h.w}（缺 ${h.missing.join(', ')}）`)
  for (const j of joined.filter(x => x.domain === D)) console.log(`  拼接词头 ${j.id}: ${j.w}`)
  for (const x of loose.filter(x => x.domain === D)) console.log(`  依赖近似 ${x.id}: ${x.w}（${x.near.join(', ')} 在句中无完整形式）`)
  for (const x of discont.filter(x => x.domain === D)) console.log(`  不连续   ${x.id}: ${x.w}`)
  for (const n of nested.filter(x => x.domain === D)) console.log(`  嵌套     ${n.id}: ${n.text}`)
  for (const x of ipaMismatch.filter(x => x.domain === D)) console.log(`  音标     ${x.id}: ${x.w} ${x.ipa}`)
  for (const x of brit.filter(x => x.domain === D)) console.log(`  英式ɒ    ${x.id}: ${x.w} ${x.ipa}`)
}
if (arg === '--list') {
  mkdirSync(AUD, { recursive: true })
  const doms = new Set(readdirSync(DATA).map(f => f.split('-b')[0]))
  const lists = { ghost, half, joined, loose, discont, ipa: ipaMismatch, brit }
  for (const d of doms) for (const [name, arr] of Object.entries(lists))
    writeFileSync(join(AUD, `${name}-${d}.json`), JSON.stringify(arr.filter(x => x.domain === d)))
  console.log('\n清单已写入 audit/{ghost,half,joined,loose,discont,ipa,brit}-<domain>.json（空数组表示无）')
}
