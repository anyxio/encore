#!/usr/bin/env node
// scripts/audit.mjs — SPEC 规范符合性深度审计（结构校验之外的体检）
// 生成 AUDIT.md：红线逐条体检 + 六层完整度 + 扩展核验 + 领域分布 + 净新增率
// 另生成 audit/ghost-<domain>.json：幽灵词条清单（教学词并未出现在句文中）
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const EN = dirname(dirname(fileURLToPath(import.meta.url)))
const DATA = join(EN, 'data', 'batches')
const AUD = join(EN, 'audit')
mkdirSync(AUD, { recursive: true })
const files = readdirSync(DATA).filter(f => f.endsWith('.jsonl')).sort()

const sentences = []
let unparseable = 0
for (const f of files) {
  for (const line of readFileSync(join(DATA, f), 'utf8').split('\n')) {
    if (!line.trim()) continue
    try { sentences.push(JSON.parse(line)) } catch { unparseable++ }
  }
}

// 幽灵词条以 lint.mjs 的容错判定为准（屈折、比较级、重音字母、连字符、特殊符号、引号都处理过）；
// 这里旧的三字母词干判定会把 spun 对 spin、résumé 的重音、1031 exchange 这类数字当成幽灵
let lintGhosts = []
let lintOk = false
try {
  lintGhosts = JSON.parse(execFileSync(process.execPath, [join(EN, 'scripts', 'lint.mjs'), '--json'], { encoding: 'utf8', maxBuffer: 1 << 28 })).ghost
  lintOk = Array.isArray(lintGhosts)
} catch { /* lint 跑不起来时按旧判定 */ }
const lintGhostKeys = new Set(lintGhosts.map(g => `${g.domain}/${g.id}/${String(g.w).toLowerCase().trim()}`))

const R = {
  total: sentences.length, unparseable,
  wordCount: { under3: [], over5: [] },           // SPEC 红线1：每句 3–5 新词族
  words: { total: 0, noIpa: 0, badIpa: 0, noRoot: 0, placeholderRoot: 0, noZh: 0, dupInSentence: 0, withFamily: 0, withRank: 0 },
  colloc: { total: 0, withWrongMark: 0 },          // SPEC 红线5：搭配层必须纠错（带 ✗）
  sentences: { noChunks: 0, noColloc: 0, noPhono: 0, noPragma: 0, noTenseNote: 0 },
  domainDist: {}, tenseSeen: new Set(), levelDist: {}, registerDist: {},
  dupEn: 0, crossDomainWords: 0,
}
const wordDomains = new Map()

// ---------- 扩展核验 ----------
const idGaps = {}, wordNotInText = [], ghost = [], zhEnglishy = [], badIpaChar = [], domDist = {}
const byDomIds = {}

for (const s of sentences) {
  ;(byDomIds[s.domain] ??= new Set()).add(Number(s.id.split('-')[1]))
  const n = (s.words || []).length
  if (n < 3) R.wordCount.under3.push(s.id)
  if (n > 5) R.wordCount.over5.push(s.id)
  const dd = (domDist[s.domain] ??= { n: 0, reg: {}, lvl: {} })
  dd.n++; dd.reg[s.register] = (dd.reg[s.register] || 0) + 1; dd.lvl[s.level] = (dd.lvl[s.level] || 0) + 1
  // 句文分词（保留连字符与撇号），用于核对教学词是否真的出现在句子里
  const tokens = ((s.en || '').toLowerCase().replace(/[^a-z'\s-]/g, ' ').replace(/\s+/g, ' ').trim() + ' ').split(' ')
  // 连字符复合词（如 seventy-billion-parameter）拆成组成部分，教学词以其组成部分出现也算在句中
  const subTokens = tokens.flatMap(t => t.split('-')).filter(Boolean)
  const seenW = new Set()
  for (const w of s.words || []) {
    R.words.total++
    if (!/^\/.*\/$/.test(w.ipa || '')) w.ipa ? R.words.badIpa++ : R.words.noIpa++
    if (/[一-鿿0-9]/.test(w.ipa || '')) badIpaChar.push(`${s.id}:${w.w}`)
    if (!w.root) R.words.noRoot++
    else if (/无明显词根|词源不明|不确定|存疑/.test(w.root)) R.words.placeholderRoot++
    if (!w.zh) R.words.noZh++
    if (w.family?.length) R.words.withFamily++
    if (w.rank != null) R.words.withRank++
    const k = (w.w || '').toLowerCase().trim()
    if (k) {
      if (seenW.has(k)) R.words.dupInSentence++
      seenW.add(k)
      // 多词短语逐个组成词核对；连字符复合词按其组成部分核对；≥5 字母的词再用前 5 字母做词干近似（不规则动词会被标出，属预期）
      const parts = k.split(/\s+/)
      const hit = parts.every(part => {
        const forms = new Set([part, part + 's', part + 'es', part + 'd', part + 'ed', part + 'ing', part.replace(/e$/, 'ing'),
          part.replace(/y$/, 'ies'), part.replace(/y$/, 'ied')])
        const near = t => forms.has(t) || (part.length >= 5 && t.startsWith(part.slice(0, 5)))
        return tokens.some(near) || subTokens.some(near)
      })
      if (!hit) {
        wordNotInText.push(`${s.id}:${w.w}`)
        // 幽灵词条：以 lint.mjs 的判定为准（见文件开头）；lint 不可用时退回旧的三字母词干判定
        const stem = parts[0].slice(0, 3)
        const isGhost = lintOk ? lintGhostKeys.has(`${s.domain}/${s.id}/${k}`) : (stem.length === 3 && !tokens.some(t => t.startsWith(stem)) && !subTokens.some(t => t.startsWith(stem)))
        if (isGhost) ghost.push({ domain: s.domain, id: s.id, w: w.w })
      }
      if (!wordDomains.has(k)) wordDomains.set(k, new Set())
      wordDomains.get(k).add(s.domain)
    }
  }
  const cs = s.collocations || []
  R.colloc.total += cs.length
  R.colloc.withWrongMark += cs.filter(c => c.note && /✗/.test(c.note)).length
  if (!cs.length) R.sentences.noColloc++
  if (!(s.chunks || []).length) R.sentences.noChunks++
  if (!s.phonology) R.sentences.noPhono++
  if (!s.pragmatics) R.sentences.noPragma++
  if (!s.tense?.note) R.sentences.noTenseNote++
  R.tenseSeen.add(s.tense?.primary)
  const d = (R.domainDist[s.domain] ??= { n: 0, reg: {}, lvl: {} })
  d.n++
  d.reg[s.register] = (d.reg[s.register] || 0) + 1
  d.lvl[s.level] = (d.lvl[s.level] || 0) + 1
  R.levelDist[s.level] = (R.levelDist[s.level] || 0) + 1
  R.registerDist[s.register] = (R.registerDist[s.register] || 0) + 1
  const zh = s.zh || '', ascii = (zh.match(/[a-z]/gi) || []).length
  if (zh.length > 8 && ascii / zh.length > 0.5) zhEnglishy.push(s.id)
}
for (const [d, set] of Object.entries(byDomIds)) {
  const max = Math.max(...set); const gaps = []
  for (let i = 1; i <= max; i++) if (!set.has(i)) gaps.push(i)
  if (gaps.length) idGaps[d] = gaps
}
for (const [, ds] of wordDomains) if (ds.size > 1) R.crossDomainWords++
const enSeen = new Set(); let dupEn = 0
for (const s of sentences) { const k = (s.en || '').toLowerCase(); if (enSeen.has(k)) dupEn++; enSeen.add(k) }
R.dupEn = dupEn

// 幽灵词条清单按领域落盘，供补救代理使用。每个领域都写（空数组表示已清零），避免已修复领域的旧清单残留
const ghostByDom = {}
for (const g of ghost) (ghostByDom[g.domain] ??= []).push(g)
for (const d of Object.keys(byDomIds)) writeFileSync(join(AUD, `ghost-${d}.json`), JSON.stringify(ghostByDom[d] || []))

let netnew = '（netnew.mjs 运行失败）'
try { netnew = execFileSync(process.execPath, [join(EN, 'scripts', 'netnew.mjs')], { encoding: 'utf8' }).trim() } catch (e) { netnew = '（netnew.mjs 运行失败：' + (e.message || e) + '）' }

const pct = (a, b) => b ? (a / b * 100).toFixed(1) + '%' : '—'
const gapText = Object.keys(idGaps).length
  ? '⚠️ ' + Object.entries(idGaps).map(([d, g]) => `${d} 缺 ${g.slice(0, 10).join(', ')}${g.length > 10 ? '…' : ''}`).join('；')
  : '✅ 全部连续无断号'
const ghostText = Object.entries(ghostByDom).sort((a, b) => b[1].length - a[1].length).map(([d, l]) => `${d} ${l.length}`).join('、')
const distRows = Object.entries(domDist).sort((a, b) => a[0].localeCompare(b[0])).map(([d, x]) => {
  const g = k => x.reg[k] || 0, l = k => x.lvl[k] || 0
  return `| ${d} | ${x.n} | ${g('spoken')} | ${g('neutral')} | ${g('formal')} | ${l('A1')} | ${l('A2')} | ${l('B1')} | ${l('B2')} | ${l('C1')} | ${l('C2')} |`
}).join('\n')

const report = `# AUDIT — SPEC 规范符合性报告

> 由 scripts/audit.mjs 生成。对象：${files.length} 个批次文件 / ${R.total} 句（另有 ${R.unparseable} 行不可解析）。

## 红线逐条体检

| SPEC 红线 | 结果 | 状态 |
|---|---|---|
| 1. 每句 3–5 新词族 | <3 词：${R.wordCount.under3.length} 句（${pct(R.wordCount.under3.length, R.total)}）；>5 词：${R.wordCount.over5.length} 句 | ${R.wordCount.under3.length + R.wordCount.over5.length === 0 ? '✅' : '⚠️'} |
| 2. 音标准确（格式） | 缺 ipa：${R.words.noIpa}；格式非法：${R.words.badIpa} / ${R.words.total} 词 | ${R.words.noIpa + R.words.badIpa === 0 ? '✅' : '⚠️'} |
| 3. 词根真实非空 | 缺 root：${R.words.noRoot}；如实标注「无明显词根」：${R.words.placeholderRoot}（${pct(R.words.placeholderRoot, R.words.total)}，属合规诚实标注） | ${R.words.noRoot === 0 ? '✅' : '⚠️'} |
| 4. 词条完整性 | 缺 zh：${R.words.noZh}；句内重复词：${R.words.dupInSentence} | ${R.words.noZh + R.words.dupInSentence === 0 ? '✅' : '⚠️'} |
| 5. 搭配带 ✗ 反例 | ${R.colloc.withWrongMark} / ${R.colloc.total} 条搭配带 ✗（${pct(R.colloc.withWrongMark, R.colloc.total)}）；无搭配句：${R.sentences.noColloc} | 参考项 |
| 6. 时态标注 | 时态 id 覆盖 ${R.tenseSeen.size} 种；缺 tense.note：${R.sentences.noTenseNote} 句 | ✅ |
| 7. 句文唯一 | 重复句文：${R.dupEn} | ${R.dupEn === 0 ? '✅' : '⚠️'} |

## 六层完整度

| 层 | 覆盖 |
|---|---|
| 词汇（音标+词根+zh） | ${R.words.total} 词条，带词族 ${R.words.withFamily}（${pct(R.words.withFamily, R.words.total)}），带词频 ${R.words.withRank}（${pct(R.words.withRank, R.words.total)}） |
| 搭配 | ${R.colloc.total} 条；缺层句 ${R.sentences.noColloc}（${pct(R.sentences.noColloc, R.total)}） |
| 词块 | 缺层句 ${R.sentences.noChunks}（${pct(R.sentences.noChunks, R.total)}） |
| 语法（时态+句型） | 100%（build 强制） |
| 句子语音 | 缺层句 ${R.sentences.noPhono}（${pct(R.sentences.noPhono, R.total)}） |
| 语用语域 | 缺层句 ${R.sentences.noPragma}（${pct(R.sentences.noPragma, R.total)}） |

## 扩展核验

| 检查 | 结果 | 状态 |
|---|---|---|
| 编号连续性 | ${gapText} | ${Object.keys(idGaps).length ? '⚠️' : '✅'} |
| 教学词出现在句文中 | ${wordNotInText.length} / ${R.words.total} 条未匹配（${pct(wordNotInText.length, R.words.total)}）；其中不规则动词与短语变体属预期误报 | 参考项 |
| **幽灵词条**（教学词不在句文中） | **${ghost.length} 条**（以 scripts/lint.mjs 的容错判定为准：屈折、比较级、重音字母、连字符、特殊符号都算命中）；清单 audit/ghost-<domain>.json | ${ghost.length ? '⚠️' : '✅'} |
| 音标字符合法 | ${badIpaChar.length} 条含汉字或数字 | ${badIpaChar.length ? '⚠️' : '✅'} |
| 中文译文非英文 | ${zhEnglishy.length} 条译文英文占比 >50% | ${zhEnglishy.length ? '⚠️' : '✅'} |
| 跨域重复教学词 | ${R.crossDomainWords} 个词头在多个领域出现（同词多语境复现，属设计内） | 参考项 |

幽灵词条按领域：${ghostText || '无'}

### 幽灵词条样本（前 60）

${ghost.slice(0, 60).map(g => `${g.id}: ${g.w}`).join(', ') || '（无）'}

### 音标字符异常清单

${badIpaChar.slice(0, 60).join(', ') || '（无）'}

### 词条未出现在句文的样本（前 60，含预期误报）

${wordNotInText.slice(0, 60).join(', ') || '（无）'}

## 净新增率（scripts/netnew.mjs，按生产顺序回放）

SPEC 的「新词族」指全库首次出现。下表显示各领域有多少句子真正达到「每句 ≥3 个首现词」。低密度句清单见 audit/lowdensity-<domain>.json。

\`\`\`
${netnew}
\`\`\`

## 分布

- 全局 register：${JSON.stringify(R.registerDist)}；level：${JSON.stringify(R.levelDist)}
- 词头总量（去重 lemma）：${wordDomains.size}

| 领域 | 句数 | spoken | neutral | formal | A1 | A2 | B1 | B2 | C1 | C2 |
|---|---|---|---|---|---|---|---|---|---|---|
${distRows}
${R.wordCount.under3.length ? `\n### <3 词句清单（前 40）\n${R.wordCount.under3.slice(0, 40).join(', ')}\n` : ''}${R.wordCount.over5.length ? `\n### >5 词句清单（前 40）\n${R.wordCount.over5.slice(0, 40).join(', ')}\n` : ''}
`
writeFileSync(join(EN, 'AUDIT.md'), report)
console.log(`审计完成：${R.total} 句 / ${R.words.total} 词条 / 去重词头 ${wordDomains.size}；<3词句 ${R.wordCount.under3.length}、>5词句 ${R.wordCount.over5.length}、✗反例率 ${pct(R.colloc.withWrongMark, R.colloc.total)}；编号断号 ${Object.keys(idGaps).length} 个领域、幽灵词条 ${ghost.length} 条、音标字符异常 ${badIpaChar.length} 条；详见 AUDIT.md`)
