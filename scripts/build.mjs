#!/usr/bin/env node
// scripts/build.mjs — 校验全部批次数据，生成 index/ 与 STATUS.md
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const EN = dirname(dirname(fileURLToPath(import.meta.url)))
const DATA = join(EN, 'data', 'batches')
const TAX = join(EN, 'taxonomy')
const IDX = join(EN, 'index')
mkdirSync(IDX, { recursive: true })
mkdirSync(join(IDX, 'sentences'), { recursive: true })
mkdirSync(DATA, { recursive: true })

const tenses = JSON.parse(readFileSync(join(TAX, 'tenses.json'), 'utf8')).tenses
const tenseIds = new Set(tenses.map(t => t.id))
const domainsCfg = JSON.parse(readFileSync(join(TAX, 'domains.json'), 'utf8'))
const DOMAINS = domainsCfg.domains
const registers = new Set(['spoken', 'neutral', 'formal'])
const levels = new Set(['A1', 'A2', 'B1', 'B2', 'C1', 'C2'])
const diffs = new Set(['i+1', 'i+2', 'i+3'])
const idRe = new RegExp(`^(${Object.keys(DOMAINS).join('|')})-(\\d{4})$`)

// 词频锚点（可选）：word rank
let freq = null
const freqPath = join(TAX, 'frequency-en-50k.txt')
if (existsSync(freqPath)) {
  freq = new Map()
  readFileSync(freqPath, 'utf8').split('\n').forEach((line, i) => {
    const w = (line.split(' ')[0] || '').trim().toLowerCase()
    if (w) freq.set(w, i + 1)
  })
}

const files = readdirSync(DATA).filter(f => f.endsWith('.jsonl')).sort()
const sentences = []
const errors = []
const seenIds = new Map()
const seenEn = new Map()

for (const f of files) {
  const lines = readFileSync(join(DATA, f), 'utf8').split('\n')
  lines.forEach((line, idx) => {
    if (!line.trim()) return
    let o
    try { o = JSON.parse(line) } catch (e) { errors.push(`${f}:${idx + 1} JSON解析失败: ${e.message}`); return }
    const loc = `${f}#${o.id ?? idx + 1}`
    const need = (k) => o[k] === undefined || o[k] === null || o[k] === ''
    for (const k of ['id', 'category', 'domain', 'scenario', 'register', 'level', 'difficulty', 'en', 'zh', 'tense', 'patterns', 'words']) {
      if (need(k)) errors.push(`${loc} 缺少必填字段 ${k}`)
    }
    if (errors.length && errors[errors.length - 1].startsWith(`${loc} 缺少`)) return
    const m = idRe.exec(o.id)
    if (!m) errors.push(`${loc} id 格式非法: ${o.id}`)
    else if (m[1] !== o.domain) errors.push(`${loc} id 前缀(${m[1]})与 domain(${o.domain})不一致`)
    if (DOMAINS[o.domain]) {
      if (DOMAINS[o.domain].category !== o.category) errors.push(`${loc} category 应为 ${DOMAINS[o.domain].category}`)
    } else errors.push(`${loc} 未知 domain: ${o.domain}`)
    if (!registers.has(o.register)) errors.push(`${loc} register 非法: ${o.register}`)
    if (!levels.has(o.level)) errors.push(`${loc} level 非法: ${o.level}`)
    if (!diffs.has(o.difficulty)) errors.push(`${loc} difficulty 非法: ${o.difficulty}`)
    if (!Array.isArray(o.patterns) || o.patterns.length < 1) errors.push(`${loc} patterns 至少 1 条`)
    if (!o.tense || !tenseIds.has(o.tense.primary || '')) errors.push(`${loc} tense.primary 非法: ${o.tense && o.tense.primary}`)
    if (o.tense && Array.isArray(o.tense.secondary)) {
      for (const t of o.tense.secondary) if (!tenseIds.has(t)) errors.push(`${loc} tense.secondary 非法: ${t}`)
    }
    if (!Array.isArray(o.words) || o.words.length < 2) errors.push(`${loc} words 至少 2 条`)
    else o.words.forEach((w, i) => {
      const wl = `${loc} words[${i}]`
      if (!w.w) errors.push(`${wl} 缺 w`)
      if (!/^\/.*\/$/.test(w.ipa || '')) errors.push(`${wl} ipa 格式非法: ${w.ipa}`)
      if (!w.root || w.root.length < 2) errors.push(`${wl} 缺 root`)
      if (!w.zh) errors.push(`${wl} 缺 zh`)
      if (w.family !== undefined && !Array.isArray(w.family)) errors.push(`${wl} family 必须是数组`)
    })
    const key = (o.en || '').trim().toLowerCase()
    if (seenIds.has(o.id)) errors.push(`${loc} id 重复(首见于 ${seenIds.get(o.id)})`)
    else seenIds.set(o.id, loc)
    if (seenEn.has(key)) errors.push(`${loc} 句文重复(首见于 ${seenEn.get(key)})`)
    else seenEn.set(key, loc)
    if (errors.filter(e => e.startsWith(loc)).length === 0) sentences.push(o)
    else sentences.push({ ...o, _invalid: true })
  })
}

if (errors.length) {
  console.error(`✗ 校验失败 ${errors.length} 处：\n` + errors.slice(0, 60).map(e => '  ' + e).join('\n') + (errors.length > 60 ? `\n  ...共 ${errors.length} 处` : ''))
  process.exit(1)
}

// ---------- 聚合 ----------
const valid = sentences
// 用 null 原型对象，避免词条名撞上 Object.prototype 属性（如 constructor/toString）导致误判「已存在」
const wordsIndex = Object.create(null)
const rootClusters = Object.create(null)
const phrases = Object.create(null)
const byDomain = Object.create(null)
const tenseMatrix = {}
const patternCounts = {}
const levelDist = {}; const registerDist = {}; const diffDist = {}

for (const s of valid) {
  ;(byDomain[s.domain] ??= []).push(s)
  for (const t of [s.tense.primary, ...(s.tense.secondary || [])]) {
    const m = (tenseMatrix[t] ??= { total: 0, byDomain: {} })
    m.total++; m.byDomain[s.domain] = (m.byDomain[s.domain] ?? 0) + 1
  }
  for (const p of s.patterns || []) patternCounts[p] = (patternCounts[p] ?? 0) + 1
  levelDist[s.level] = (levelDist[s.level] ?? 0) + 1
  registerDist[s.register] = (registerDist[s.register] ?? 0) + 1
  diffDist[s.difficulty] = (diffDist[s.difficulty] ?? 0) + 1

  for (const w of s.words) {
    const key = w.w.toLowerCase().trim()
    const rank = w.rank ?? (freq ? (freq.get(key) ?? null) : null)
    if (wordsIndex[key]) {
      const e = wordsIndex[key]
      e.sentenceIds.push(s.id)
      if (!e.domains.includes(s.domain)) e.domains.push(s.domain)
      if (rank && (!e.rank || rank < e.rank)) e.rank = rank
      if (w.family) e.family = [...new Set([...(e.family || []), ...w.family])]
      if (!e.rootKey && w.rootKey) e.rootKey = w.rootKey
    } else {
      wordsIndex[key] = {
        w: w.w, pos: w.pos ?? '', ipa: w.ipa, rank, root: w.root, rootKey: w.rootKey ?? '',
        zh: w.zh, family: w.family ?? [], level: w.level ?? '', domains: [s.domain], sentenceIds: [s.id]
      }
    }
    const rk = (w.rootKey || key).toLowerCase()
    if (!rootClusters[rk]) rootClusters[rk] = []
    if (!rootClusters[rk].includes(key)) rootClusters[rk].push(key)
  }
  for (const c of s.collocations || []) {
    const k = c.c.toLowerCase()
    if (!phrases[k]) phrases[k] = { type: 'collocation', text: c.c, zh: c.zh ?? '', note: c.note ?? '', sentenceIds: [] }
    phrases[k].sentenceIds.push(s.id)
  }
  for (const ch of s.chunks || []) {
    const k = ch.c.toLowerCase()
    if (!phrases[k]) phrases[k] = { type: 'chunk', text: ch.c, zh: ch.zh ?? '', note: '', sentenceIds: [] }
    phrases[k].sentenceIds.push(s.id)
  }
}

// 词频锚点覆盖率（top 20k）
const FUNCTION_WORDS = new Set('a an the this that these those i me my mine we us our ours you your yours he him his she her hers it its they them their theirs who whom which what whose where when why how and or but so if then than as of in on at to for with from by about into onto over under after before between among out up down off against during without within along across behind beyond through nor not no yes do does did done doing have has had having be am is are was were been being will would shall should can could may might must there here just also very too'.split(' '))
const SKIP_TOKENS = new Set('don won didn doesn hasn haven isn aren wasn weren wouldn shouldn couldn mustn mightn needn daren ain ll re ve m s t d em oh uh um er hmm mm hm mr mrs ms'.split(' '))
let anchor = null
if (freq) {
  const top = [...freq.entries()].filter(([, r]) => r <= 20000).map(([w]) => w)
  const have = new Set(Object.keys(wordsIndex))
  const uncovered = top.filter(w => !have.has(w))
  const uncoveredContent = uncovered.filter(w => !FUNCTION_WORDS.has(w) && !SKIP_TOKENS.has(w) && !w.includes("'"))
  anchor = { anchorSize: top.length, covered: top.length - uncovered.length, pct: +((top.length - uncovered.length) / top.length * 100).toFixed(1), topUncovered: uncovered.slice(0, 60), topUncoveredContent: uncoveredContent.slice(0, 100) }
}

// ---------- 写出 ----------
const wordCount = Object.keys(wordsIndex).length
writeFileSync(join(IDX, 'words.json'), JSON.stringify(Object.fromEntries(Object.entries(wordsIndex).sort(([a], [b]) => (wordsIndex[a].rank ?? 1e9) - (wordsIndex[b].rank ?? 1e9))), null, 0))
const clusters = Object.entries(rootClusters).map(([k, ws]) => ({ rootKey: k, size: ws.length, words: ws })).sort((a, b) => b.size - a.size)
writeFileSync(join(IDX, 'root-clusters.json'), JSON.stringify({ clusters: clusters.filter(c => c.size > 1), singletonCount: clusters.filter(c => c.size === 1).length }, null, 0))
writeFileSync(join(IDX, 'phrases.json'), JSON.stringify(phrases, null, 0))
for (const d of Object.keys(byDomain)) {
  writeFileSync(join(IDX, 'sentences', `${d}.json`), JSON.stringify({ domain: d, sentences: byDomain[d] }, null, 0))
}
writeFileSync(join(IDX, 'sentences', 'all.json'), JSON.stringify({ sentences: valid }, null, 0))

const perDomain = {}
for (const [d, cfg] of Object.entries(DOMAINS)) {
  perDomain[d] = { zh: cfg.zh, category: cfg.category, target: cfg.targetSentences, current: (byDomain[d] ?? []).length }
}
const coverage = {
  totals: { batches: files.length, sentences: valid.length, wordFamilies: wordCount, estimatedLemmas: Math.round(wordCount * 2.1), phrases: Object.keys(phrases).length, rootClusters: clusters.filter(c => c.size > 1).length },
  perDomain, tenseMatrix, patternCounts, levelDist, registerDist, diffDist, anchor
}
writeFileSync(join(IDX, 'coverage.json'), JSON.stringify(coverage, null, 2))

// STATUS.md
const pct = (a, b) => b ? (a / b * 100).toFixed(1) + '%' : '—'
const rows = Object.entries(perDomain).map(([d, p]) => `| ${p.category} | ${d} ${p.zh} | ${p.target} | ${p.current} | ${pct(p.current, p.target)} |`).join('\n')
const tenseRows = tenses.map(t => `| ${t.zh} (${t.id}) | ${tenseMatrix[t.id]?.total ?? 0} |`).join('\n')
const nextTargets = anchor ? anchor.topUncoveredContent.slice(0, 40).join(', ') : '（无锚点表）'
writeFileSync(join(EN, 'STATUS.md'), `# STATUS — 构建报告

> 由 \`scripts/build.mjs\` 生成，勿手改。总目标：20,000+ 词族 / 约 6,000 句。

## 总量

| 批次 | 句子 | 词族 | ≈词形(×2.1) | 短语/搭配 | 词根簇 |
|---|---|---|---|---|---|
| ${coverage.totals.batches} | ${coverage.totals.sentences} | **${coverage.totals.wordFamilies}** / 20,000 (${pct(coverage.totals.wordFamilies, 20000)}) | ${coverage.totals.estimatedLemmas} | ${coverage.totals.phrases} | ${coverage.totals.rootClusters} |

## 领域进度

| 大类 | 领域 | 目标句数 | 当前 | 完成度 |
|---|---|---|---|---|
${rows}

## 时态覆盖（句次）

| 时态 | 句次 |
|---|---|
${tenseRows}

## 分布

- level: ${JSON.stringify(levelDist)}
- register: ${JSON.stringify(registerDist)}
- difficulty: ${JSON.stringify(diffDist)}
- 句型覆盖数: ${Object.keys(patternCounts).length}

## 词频锚点（top 20k 覆盖）

${anchor ? `${anchor.covered} / ${anchor.anchorSize}（${anchor.pct}%）` : '未加载频率表'}

**下一批优先覆盖的锚点词**：${nextTargets}
`)

console.log(`✓ 批次 ${files.length} | 句子 ${valid.length} | 词族 ${wordCount} | 短语 ${Object.keys(phrases).length} | 句型 ${Object.keys(patternCounts).length}${anchor ? ` | 锚点覆盖 ${anchor.pct}%` : ''}`)
