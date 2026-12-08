# Encore — 句子驱动的英语知识库

以「一句多点」为原则的英语学习库：每个句子同时承载六层教学价值（词汇 / 搭配 / 词块 / 时态句型 / 句子语音 / 语用语域），用最少的句子覆盖最多的词族、搭配与语法点。界面支持给每个句子和词头配女声、男声两套音频，并配有间隔复习和四种练习模式。

名字取自 **encore**：安可，再来一遍。间隔复习，就是给每句话一次又一次的安可。

## 现状（2026-12-08）

| 指标 | 数值 |
|---|---|
| 句子 | 10,200 句 / 204 批 / 26 个领域 |
| 词条 | 31,810 条，去重词头 27,905 个 |
| 密度 | 词条级净新增率 87.7%；每句 ≥3 个全库首现词的句子占 73.8% |
| 音频 | 不入库。句子和词头各可配男女两套，全量 76,244 个 mp3，约 1.7GB |
| 质量 | 幽灵词条 0、英式元音 0、构建 0 错误（`node scripts/audit.mjs` 可复现） |

## 目录

```
encore/
├── README.md               # 本文件
├── SPEC.md                 # 数据规范与质量红线（改数据前必读）
├── schema/sentence.schema.json
├── taxonomy/               # 时态、句型、领域清单、词频锚点
├── data/batches/           # 原始数据：{domain}-b{NNN}.jsonl，每行一句
├── scripts/                # build / lint / audit / netnew
├── index/                  # 构建产物（UI 读；不入库，由 build 生成）
├── audit/                  # order.json 是冻结的回放顺序；其余为生成的清单
├── audio/                  # 音频（不入库；目录约定见「音频」一节）
└── ui/                     # Next.js 16 学习界面
```

## 快速开始

需要 Node ≥ 22。首次或数据变动后，先重建索引：

```bash
node scripts/build.mjs              # 校验全部批次 + 生成 index/ 与 STATUS.md
cd ui && npm install && npm run build
npm start                           # http://127.0.0.1:7777
```

界面：

| 路径 | 内容 |
|---|---|
| `/` | 句卡流：按领域 / 级别 / 难度筛选，空格播放、认识 / 模糊 / 不认识写入复习计划 |
| `/review` | FSRS 间隔复习（1–4 键评分，进度存浏览器本地） |
| `/listen` `/dictation` `/cloze` `/collocation` | 听音辨义、听写、挖空填空、搭配纠错 |
| `/graph` | 词根星座图 |
| `/coverage` | 覆盖率报告 |

首页与图谱按需取数（`/api/sentence/<id>`、`/api/word/<词头>`、`/api/graph`），服务端进程会缓存词索引与聚类：**数据或索引更新后要重启服务**。

## 音频

本仓库不含音频。界面可以给每个句子和词头配女声、男声两套 mp3，用你选择的 TTS 生成后按下面的约定放进 `audio/`，再重新 build 并重启服务：

```
audio/
├── sentences/<领域>/<female|male>/<句子 id>.mp3
├── words/<female|male>/<词头>.mp3     # 词头里的空格和斜杠换成 _；首字母之后还有大写的加 ~（如 SAD~.mp3）
└── manifest.json                      # 哪些句子、词头有哪个音色，格式见 ui/src/lib/audio.ts
```

没有音频时界面照常可用：不显示播放按钮，听音辨义和听写两个模式改为看中文提示作答。

## 改数据

1. 读 `SPEC.md`，写 `data/batches/{domain}-b{NNN}.jsonl`（每行一个 JSON 句子对象）
2. `node scripts/build.mjs` 校验并重建索引，错误清零才算完成
3. `node scripts/lint.mjs` 补充核验（幽灵词条、半幽灵、屈折词头、英式元音等）；`node scripts/audit.mjs` 出 `AUDIT.md`；`node scripts/netnew.mjs` 看净新增率
4. 句文或词头变了，对应的音频需要重新生成，然后重启 UI

## 领域与句数（合计 10,200 / 26 领域）

| 大类 | 领域 | 句数 |
|---|---|---|
| tech 科技 | ai 人工智能 · games 游戏 · dev 软件开发 | 400 / 400 / 400 |
| tech 科技 | space 航天 · robotics 机器人 · auto 汽车 | 350 / 350 / 350 |
| life 生活 | food 餐饮 · brands 品牌商品 | 350 / 350 |
| life 生活 | daily 生活社交 · travel 旅行 · health 健康 · relationship 情感家庭 · home 家居 | 各 300 |
| work 职场 | business 商务 · finance 金融 · law 法律 | 350 / 300 / 300 |
| media 媒体 | media 新闻媒体 | 250 |
| world 知识 | nature 自然 · sports 体育 · art 艺术 · education 教育 · science 科学 · myth 神话 · history 历史 · military 军事 | 各 300 |
| core 核心 | core 通用核心 | 2,150 |

## 方法论依据

- Sentence Mining / 可理解输入 i+1（Krashen；antimoon、Refold 实践）
- Lexical Approach（M. Lewis）：搭配与词块独立成层
- Nation 词汇知识框架：词族 + 词频 + 深度知识
- 词汇量锚点：Nation 2006（书面 98% 覆盖需 8–9k 词族）；Brysbaert 2016（受教育母语 ≈20k 词族 / 42k 词形）

## 赞助

如果 Encore 对你有帮助，欢迎请我喝杯咖啡。赞助纯属自愿，不提供对价，也不构成任何售后承诺。

<p>
  <img src=".github/funding/wechat.jpg" alt="微信收款码" width="220">
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src=".github/funding/alipay.jpg" alt="支付宝收款码" width="220">
</p>

收款码以本仓库 README 里的这两张为准，其他地方出现的都不是我的。

## 许可

- 代码与数据：[MIT](LICENSE)。
- 例外：`taxonomy/frequency-en-50k.txt` 取自 [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) 的 2018 年英文列表（基于 OpenSubtitles 2018 语料）的前 50,000 行，内容许可为 CC BY-SA 4.0；该文件及其衍生作品仍适用 CC BY-SA 4.0。
- 界面内置的字体 Noto Sans（`ui/src/app/fonts/NotoSans-Var.ttf`）按 SIL Open Font License 1.1 再分发，版权声明与许可见同目录的 `OFL.txt`。
