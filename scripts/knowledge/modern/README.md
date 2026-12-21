# 梦境词库 · 本地编辑版

解压后打开 browse.html。默认显示项目后台列出的 500 个候选主题，按 20 个分类筛选。输入 grandpa 可以查到 Grandfather，点击 Key、Door 可继续阅读。所有稿件均为未发布的英文编辑稿。正式站和后台审核状态保持原样。

## 本期交付

- 按 PRD 第 7.4 至 7.7 节加工。完整候选名单以 backend/editorial.mjs 导出的 candidates 为准，每类 25 条。复用 44 条独立稿，另写 456 条，其中 287 条原先只有主题素材，168 条缺稿，1 条另按餐桌场景撰写。
- plan-500.csv 面向编辑，plan-500.jsonl 面向后续开发。两份均按后台原顺序导出，包含候选标识、分类、别名、简短释义、两个场景、反思问题、站内关联、SEO 草稿、建议路径和来源信息。每个关联目标都在这 500 条内。别名和拼写变体不单独创建页面。
- plan-coverage.csv 对照项目标识和全库内部键。例子包括 nails 对应 fingernail，arms 对应 arm，knife 只写餐桌礼仪，映射到独立的 table-knife。原来的历史 knife 词条仍然隔离。项目标识与 URL 建议保持一致。
- 例子均为虚构，不使用私人梦境或未授权案例。场景中给出可能感受和生活联想，避免把梦当成预言或诊断。英文正文可独立阅读。归类、别名、文化背景、发布价值和页面冲突仍需编辑复核。
- 自动校验确认 500 个标识与后台一致，共 1,000 个情境和 500 个问题。所有释义、情境与问题合计 2,000 段，无完全重复。用连续四个英文单词组成的集合做相似度检查，辅助发现重复措辞。不会自动判断语义或批准发布。
- 1,224 条站内关联全部有目标，每个候选都有其他词条指向它。建议路径未随本批更新发布。没有使用付费 API、线上数据库或用户日记。
- 这 500 条经过逐条内容复核，属于知识库短稿。摘要中 95 条单独编写，其他条目由复核后的简释和反思问题组成。snippets.tsv 保存单独编写的摘要。needs_review 表示尚未进行上线审批。
- 在项目根目录运行 `python -B -X utf8 scripts/knowledge/modern/audit.py` 可使用本地留存的 audit-baseline-500.jsonl 对比审校前后变化。对照报告与表格仅在有原始快照时才能重建。更新词库和运行 verify.py 无需原始快照。

## 全库与候选集的区别

- individual.csv 含 516 条独立稿，其中 16 条来自候选清单之外，包括既有 Snake、Water、Teeth。全库另有 1,677 个只有主题关联的词头、104 组共享参考角度。共享角度仅供编辑参考。
- 历史清单共有 2,255 个词头。241 条敏感、过时或语义不清的历史素材继续隔离，held.csv 不随压缩包分发。原书审核提示仅描述历史材料。source_ids 用于追溯词头，不为现代解读提供科学证据。
- cards.jsonl 和 editor.sqlite 使用全库内部键。candidate_plan 表用 project_slug 关联 cards.slug，lookup 为全文检索表。项目导出文件的 related 是项目标识，全库的 related 是内部键。所有稿件都标为 needs_review，publishable 固定为 0。
- 本地查阅不联网。仅主动点击文化出处链接时会访问第三方网站。

## 内容来源及复用判断

1. 历史词头、别名、原书索引来自 [Miller 数据集与许可](https://github.com/siteboss777-lgtm/miller-dream-dictionary/blob/012e9306329dca870080d2c295fac0e6d96f20c5/LICENSE)，随附 CC0 1.0 和原许可。现代段落由本项目编写。历史原文、预言与诊断没有导入现代段落。
2. 三篇原稿来自项目 docs/copy/02-dream-dictionary-and-search-copy.md 第 3 至 5 节。前一批稿件在 features.tsv 和 supplement.tsv。本批 456 条为本项目原创新稿，保存在 candidates 目录的 20 份 TSV 中。额外关联词在 related.txt，主题角度在 lenses.tsv。未授予第三方对本项目新文案的开放许可。
3. Noctely — Dream Symbols Index. Hacktualiz Inc. https://noctely.com 。[开放说明](https://noctely.com/en/data)与[原始索引](https://noctely.com/api/public/dreams-index.json)标示 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。从 197 个符号中仅保留英文标识完全匹配且有经文出处的 38 条网址与出处，原法文书卷名和编号未改。详见 optional-noctely.json。未复用网页文章或宗教解读。若展示选取数据，请同时保留来源、作者、链接、许可和筛选说明。此部分不写入主 JSONL 和 SQLite。
4. [Dream Interpreter AI](https://dreaminterpreter.ai/terms-of-service)、[Dream Moods](https://www.dreammoods.com/reference/copyright.htm)、[DreamDictionary.org](https://www.dreamdictionary.org/terms-of-use/) 未提供适合本项目批量商用的许可，不采集、不翻译或改写其词典正文。[DreamFolia 示例](https://dreamfolia.com/dreams/snake/)仅参考按情境组织和引导反思的思路。未推断竞品内部采用的模型或数据库。
5. V1 已隔离的其他候选源、许可不清的摘要与空下载文件未参与构建。

## 离线复现

在项目根目录使用支持 SQLite FTS5 与 serialize 的 Python 3.11+ 以及项目已有的 Node.js，保留 V1 references.jsonl、topic-coverage.csv、原许可证、项目文案及核验过的 Noctely 快照 raw/noctely-index.json。快照变更时先比对来源授权、内容、经文标签和脚本中的 SHA-256。脚本均不联网。

```
python -B -X utf8 scripts/knowledge/modern/build.py
python -B -X utf8 scripts/knowledge/modern/verify.py
```

本地输出在 .dream-data/knowledge/modern/，压缩包为同级 modern-editorial.zip。解压使用无需安装 Python。示例检索如下。

```sql
SELECT p.project_slug, p.category, c.title
FROM lookup JOIN cards c ON c.slug = lookup.slug
JOIN candidate_plan p ON p.card_slug = c.slug
WHERE lookup MATCH 'keys' ORDER BY rank LIMIT 10;
```
