# taxonomy/

| 文件 | 内容 |
|---|---|
| `tenses.json` | 16 种时态的分类与 id |
| `patterns.json` | 规范句型清单 |
| `domains.json` | 领域、场景清单与目标句数 |
| `frequency-en-50k.txt` | 词频锚点：每行「词 次数」，行号即排名 |

## frequency-en-50k.txt 的来源与许可

取自 [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) 的 `content/2018/en/en_full.txt`（基于 OpenSubtitles 2018 语料）的前 50,000 行，未作其他改动。上游的许可约定是「代码 MIT、内容 CC BY-SA 4.0」，所以**这个文件及其衍生作品适用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)，不属于仓库整体的 MIT 许可**。

`scripts/build.mjs` 按行读取它来回填词头的 `rank`，并计算 top 20k 词频锚点的覆盖率。
