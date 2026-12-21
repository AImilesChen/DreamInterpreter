# Dream Interpreter 梦境知识库

本次快照按美国西海岸 2026 年 12 月 15 日归档。原始下载时间为 12 月 16 日 UTC。资料位于项目的 `.dream-data/knowledge/`，没有连接线上解梦服务。该目录不在公开静态资源目录中，Git 默认忽略。

## 本地查阅

双击 `browse.html` 后，输入英文词条、拼写变体或短语。搜索优先返回词头，再返回包含关键词的原文。可尝试 snake、tooth、mice 和 spider web。查阅页无需服务器，无外部脚本。只有主动点击来源链接时才会打开外部网站。

| 文件 | 用途 |
|---|---|
| `dreams.sqlite` | 仅含 Miller 历史参考正文、来源、别名、交叉引用、项目选题和 FTS5 全文索引 |
| `references.jsonl` | 一行一个带正文的标准词条，包含原始词头、页码、原始行、段落 ID、校对提示及相关词 |
| `dictionary.csv` | 供编辑筛选的主库目录，不含长篇原文 |
| `unresolved.csv` | 无可靠匹配的交叉引用，如原书中的 etc、kindred words，保留待核 |
| `topic-coverage.csv` | 与项目 500 个既有候选主题逐项对照。只认词头或明确的变体，不把原文偶然提及当作覆盖 |
| `review.sqlite` | 隔离保存的全量索引与待核验材料，禁止直接接入发布流程 |
| `catalog.csv` 和 `merges.csv` | 三源全量概念目录、合并前后词头及源行号，可据此恢复同名的不同解释 |
| `statistics.json` 和 `sources.json` | 汇总统计、源地址、Git 版本与 SHA-256 摘要 |
| `raw/` | 原始资料、许可说明和导出页。Atlas CSV 只用于校对 JSONL，未重复计数 |

便携主库压缩包只包含主库、查阅页、主库导出文件、Miller 原始数据与授权依据、检索脚本和使用说明。全量对照表与待核验材料仅保留在本地工作目录。

## 资料边界

1. [Miller 结构化数据](https://github.com/siteboss777-lgtm/miller-dream-dictionary/tree/012e9306329dca870080d2c295fac0e6d96f20c5)的[许可文件](https://github.com/siteboss777-lgtm/miller-dream-dictionary/blob/012e9306329dca870080d2c295fac0e6d96f20c5/LICENSE)采用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。[Project Gutenberg](https://www.gutenberg.org/ebooks/926)将原书标记为美国公有领域。本项目保留作者、书名、年份、数据整理者、原始行号和原书页码。11 条缺原书页码，未补造。
2. [Dreams Atlas](https://dreamsatlas.com/dictionary/) 把简短定义标为 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。快照中 2,080 行的短定义和同义词均空，仅作选题比对。未使用详情页长文。未来如导入有效短定义，应注明 Dreams Atlas、链接词典页和许可、标明具体修改。不得将这一许可外推到网站其他内容。
3. [HeartYearning](https://github.com/ljt-one/dream-symbols-dataset/blob/0b3184e13e1e146524bc7a9faf3817c22b844982/README.md#license) 同时提到研究教育用途及商业使用时需要署名链接。仅作内部评估。对外改编、展示或传入第三方前，先明确具体授权范围并满足其[署名链接](https://tool.heartyearning.com)要求。985 条原始记录使用版本及行号定位，未将重复网址作为唯一键。
4. 未收集用户日记、竞品详情页或来源不明的汇编。公开词库没有上传到站点或模型服务。

## 统计口径与编辑限制

- 三源共 5,326 行。按保守规则归为 4,492 个索引项，保留全部来源。834 是归并的额外行数，不能当成重复正文数量。该索引包含空定义和待核验记录。
- 主库从 2,261 条 Miller 原始记录开始。Mouse 和 Mice 归为同一词头，保留所有段落。5 条只有指向其他词头的交叉引用，保留为跳转关系。最终 2,255 个带正文的词条，5,126 个不同段落，280 个原始交叉引用中有 246 个映射到目标词条。
- 归一化空白、大小写、撇号、连字符和选定的英文单复数及别名。保留不同梦境场景和多义词，如 Corn 和 Corns。未做无差别词干截断，也没有将模糊语义相似项自动合并。原始 OCR 和注释留在快照中。
- 分类仅继承本项目已匹配的选题分类。500 个候选中 322 个可参考历史正文、4 个仅有待核验摘要或另有空索引、83 个仅有空索引、91 个无匹配。未匹配项不代表资料中完全没有相关信息。
- 主库全部标为 `needs_review`，`publishable=0`。历史词书存在预兆、偏见、疾病和死亡断言。关键词标记只用于安排校对顺序，不能替代人工审核。后续应另写非断言式现代释义，保留来源，审核后再关联公开词典或 AI 检索。

## 本地命令

在项目根目录运行，使用支持 FTS5 的 Python 3.11 及以上版本和项目已有的 Node.js，不需安装额外依赖。

```powershell
python -B -X utf8 scripts/knowledge/search.py "tooth" --limit 2
python -B -X utf8 scripts/knowledge/search.py "snake" --limit 1 --json
python -B -X utf8 scripts/knowledge/build.py
python -B -X utf8 scripts/knowledge/check.py -v
```

重建只读取已下载的资料和项目静态选题，先验证哈希，再生成新的派生文件。若资源更新，应先核实许可及格式，再更新快照、清单和验收数量。不要在派生文件中直接维护编辑稿。便携版解压后可在解压目录使用 `python -B -X utf8 search.py "snake"`。
