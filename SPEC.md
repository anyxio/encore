# SPEC.md — 句子数据规范（生产者必读）

## 1. 六层模型

一个句子 = 一个 JSON 对象（JSONL 中占一行），同时承载：

1. **词汇**：`words[]` — 音标 + 词根词源 + 词族 + 翻译 + 词频排名
2. **搭配**：`collocations[]` — 统计性搭配（动词+名词、形容词+名词），标注典型错误
3. **词块**：`chunks[]` — phrasal verb、固定表达、话语块
4. **语法**：`tense`（主+次时态）+ `patterns[]`（句型/构式）
5. **句子语音**：`phonology` — 句重音、连读弱读
6. **语用语域**：`register` + `pragmatics`

## 2. 字段规范

| 字段 | 类型 | 必填 | 规则 |
|---|---|---|---|
| `id` | string | ✅ | `{domain}-\d{4}`，领域内全局递增，如 `ai-0007` |
| `category` | string | ✅ | `tech` / `life` / `work` / `media` / `core`，须与 domains.json 一致 |
| `domain` | string | ✅ | `ai/games/dev/space/robotics/auto/food/brands/daily/business/media/core/travel/health/nature/sports/art/education/finance/law/science/myth/history/relationship/home/military` |
| `tags` | string[] | 可选 | 领域内子话题自由标签，如 `llm` `esports` `ev` |
| `scenario` | string | ✅ | 优先取自 domains.json 该领域场景清单（可微调措辞） |
| `register` | string | ✅ | `spoken` / `neutral` / `formal` |
| `level` | string | ✅ | `A1/A2/B1/B2/C1/C2`（句子整体难度） |
| `difficulty` | string | ✅ | `i+1`（约 2 新元素）/ `i+2`（3–4）/ `i+3`（5） |
| `en` | string | ✅ | 自然地道的完整句；禁止中式英语、禁止词典拼凑 |
| `zh` | string | ✅ | 自然中文翻译，得意忘形，不逐词直译 |
| `tense` | object | ✅ | `primary` 必填（tenses.json 的 id）；`secondary[]` 可选；`note` 一句话点破 |
| `patterns` | string[] | ✅ | ≥1 条；优先用 patterns.json 的规范 id（如 `svoc`、`causative-have`、`if-conditional-2`），非清单内句型可用简短自由文本 |
| `words` | object[] | ✅ | ≥2 条，本句生词/教学词 |
| `words[].w` | string | ✅ | 词条原形（lemma），小写（专有名词除外） |
| `words[].pos` | string | 建议 | 如 `n.` `v.` `adj.` `adv.` `phr.` |
| `words[].ipa` | string | ✅ | **美音** IPA，形如 `/həˈluːsɪneɪt/` |
| `words[].rank` | number | 可选 | COCA 量级词频排名；不确定就省略（构建脚本会按频率锚点回填） |
| `words[].root` | string | ✅ | 真实词源/构词（拉丁/希腊/古英语词根 + 词缀切分）；复合词给成分切分；**无把握写「无明显词根」，禁止编造** |
| `words[].rootKey` | string | 可选 | 词根聚类键（如 `spect`、`tun`、`dict`），供词根星座图聚类 |
| `words[].zh` | string | ✅ | 本语境下的精准翻译 |
| `words[].family` | string[] | 可选 | 词族展开，如 `["hallucination n. 幻觉"]` |
| `words[].level` | string | 可选 | 该词 CEFR 级别 |
| `collocations` | object[] | 建议 | `{c, zh, note?}`，note 写典型搭配错误（如 `✗ lower the error rate`） |
| `chunks` | object[] | 建议 | `{c, zh}`，词块/短语动词/固定表达 |
| `phonology` | object | 可选 | `{stress, linking}`，句子层面 |
| `pragmatics` | string | 可选 | 何时用/言外之意/语域陷阱 |

## 3. 质量红线（违反即返工）

1. **每句 3–5 个新词族**（相对已有词库；首批判量：相对句内常见高频词）。超过 5 个必须拆句。
2. **音标准确**（美音）。拿不准的词必须查证后再写。
3. **词根词源真实**。古法语/拉丁/希腊词源需有把握；无把握写「无明显词根」。宁缺毋假。
4. **句子自然地道**——母语者真的会这样说/写；优先真实语料风格（文档、新闻、论坛、对话）。
5. **搭配层必须纠错**：给出 `✗` 反例才算到位（有反例可写时）。
6. **时态标注准确**：`primary` 是主要叙事时态；每个动词的形式在 `note` 里说清。
7. **中文翻译自然**，技术术语保留英文原词（如 prompt、fine-tune）。
8. **领域内去重**：不得与已有句子重复同一词汇焦点或同一 scenario 的同质表达。

## 4. 选句策略（批内分布）

- **scenario 轮换**：从 domains.json 场景清单均匀取，单批内同场景 ≤4 句
- **register 分布**：spoken : neutral : formal ≈ 4 : 4 : 2（领域特性可偏移，如 business 2:4:4）
- **level 分布**：A2 : B1 : B2 : C1 ≈ 2 : 4 : 3 : 1（领域可偏移）
- **时态轮换**：优先覆盖 coverage.json 中计数为 0 或低的时态；一般现在/一般过去/现在完成为主轴，每批至少覆盖 6 种不同时态
- **patterns 轮换**：每批至少覆盖 10 个不同句型 id

## 5. 编号与批次

- 批次文件：`data/batches/{domain}-b{NNN}.jsonl`（NNN 三位零填充）
- 批内 50 句；id 领域内连续递增（读该领域全部已有批次取最大号续编）
- JSONL：一行一句，UTF-8，无缩进；最后留空行

## 6. 生产工作流（每批）

1. 读 `SPEC.md`、`taxonomy/domains.json`、`taxonomy/tenses.json`、`taxonomy/patterns.json`
2. 读 `data/batches/` 中该领域已有批次（避重 + 续编号）；如存在 `index/coverage.json`，优先补覆盖缺口
3. 生成 50 句并写入批次文件
4. 运行 `node scripts/build.mjs`；修复本批所有错误直至通过（不得改动其他批次与 taxonomy/schema/脚本）
5. 汇报：批次路径、句数、新增词族数、覆盖时态列表

## 7. 构建脚本做什么

`scripts/build.mjs`：解析全部批次 → 逐条校验（字段/枚举/id 唯一/句文唯一/音标格式/时态 id 合法）→ 聚合生成 `index/`（words / root-clusters / phrases / sentences / coverage）→ 更新 `STATUS.md`。校验失败即退出码 1，逐条列出错误位置。
