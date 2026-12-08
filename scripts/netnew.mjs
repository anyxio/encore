#!/usr/bin/env node
// scripts/netnew.mjs — 净新增率核查
// 按生产顺序回放全库，统计每句教学词中「全库首次出现」的数量（下称首现词）。
// SPEC 要求每句 3–5 个新词族；首现词 <3 的句子记为「低密度句」。
//
// 用法：
//   node scripts/netnew.mjs                 打印各领域统计
//   node scripts/netnew.mjs --list          并把低密度句清单写入 audit/lowdensity-<domain>.json
//   node scripts/netnew.mjs --explain <id>  打印某句每个教学词的首现位置（补救代理用）
//
// 回放顺序：首次运行时把批次文件按修改时间排序冻结到 audit/order.json，之后固定沿用，
// 这样后续修改文件（mtime 变化）不会改变度量基准。注意：审计修复曾改写部分批次文件，
// 其 mtime 晚于真实生产时间，故本度量是近似值。
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const EN = dirname(dirname(fileURLToPath(import.meta.url)))
const DATA = join(EN, 'data', 'batches')
const AUD = join(EN, 'audit')
mkdirSync(AUD, { recursive: true })
const ORDER = join(AUD, 'order.json')
let files
if (existsSync(ORDER)) files = JSON.parse(readFileSync(ORDER, 'utf8'))
else {
  files = readdirSync(DATA).filter(f => f.endsWith('.jsonl'))
    .map(f => ({ f, m: statSync(join(DATA, f)).mtimeMs })).sort((a, b) => a.m - b.m).map(x => x.f)
  writeFileSync(ORDER, JSON.stringify(files))
}
// 新增的批次文件（不在冻结顺序里）追加到末尾
for (const f of readdirSync(DATA).filter(f => f.endsWith('.jsonl') && !files.includes(f))) files.push(f)

const arg = process.argv[2]
const sentences = []
for (const f of files) for (const l of readFileSync(join(DATA, f), 'utf8').split('\n')) {
  if (!l.trim()) continue
  try { sentences.push(JSON.parse(l)) } catch {}
}
const first = new Map()   // lemma -> { id }
const rows = []           // { s, cnt, repeats: [{w, first}] }
for (const s of sentences) {
  let cnt = 0; const repeats = []
  for (const w of s.words || []) {
    const k = (w.w || '').toLowerCase().trim(); if (!k) continue
    if (first.has(k)) repeats.push({ w: w.w, first: first.get(k).id })
    else { first.set(k, { id: s.id }); cnt++ }
  }
  rows.push({ s, cnt, repeats })
}

if (arg === '--explain') {
  const id = process.argv[3]
  const r = rows.find(x => x.s.id === id)
  if (!r) { console.error('未找到 ' + id); process.exit(1) }
  console.log(`${id}  首现词 ${r.cnt}/3  句文：${r.s.en}`)
  for (const w of r.s.words || []) {
    const rep = r.repeats.find(x => x.w === w.w)
    console.log(`  ${rep ? '重复' : '首现'}  ${w.w}  ${rep ? '首见于 ' + rep.first : ''}`)
  }
  if (r.cnt < 3) console.log(`→ 需补 ${3 - r.cnt} 个首现词（替换上面的「重复」项）`)
  process.exit(0)
}

const per = {}
for (const r of rows) {
  const p = per[r.s.domain] ??= { s: 0, w: 0, nw: 0, ok: 0, low: [] }
  p.s++; p.w += (r.s.words || []).length; p.nw += r.cnt
  if (r.cnt >= 3) p.ok++; else p.low.push(`${r.s.id}(${r.cnt})`)
}
const T = Object.values(per).reduce((a, p) => ({ s: a.s + p.s, w: a.w + p.w, nw: a.nw + p.nw, ok: a.ok + p.ok }), { s: 0, w: 0, nw: 0, ok: 0 })
console.log(`全库：${T.s} 句 / ${T.w} 词条 / 首现词 ${T.nw}（净新增率 ${(T.nw / T.w * 100).toFixed(1)}%）/ 每句≥3首现词占 ${(T.ok / T.s * 100).toFixed(1)}%`)
console.log('\n领域          净新增率  达标句占比  低密度句  句数')
for (const [d, p] of Object.entries(per).sort((a, b) => a[1].ok / a[1].s - b[1].ok / b[1].s))
  console.log(d.padEnd(13), (p.nw / p.w * 100).toFixed(1).padStart(6) + '%', (p.ok / p.s * 100).toFixed(1).padStart(9) + '%', String(p.low.length).padStart(8), String(p.s).padStart(6))
if (arg === '--list') {
  // 每个领域都写（空数组表示已达标），避免已修复领域的旧清单残留
  for (const [d, p] of Object.entries(per)) writeFileSync(join(AUD, `lowdensity-${d}.json`), JSON.stringify(p.low))
  console.log('\n低密度句清单已写入 audit/lowdensity-<domain>.json')
}
