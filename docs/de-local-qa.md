# 德语版维护与验收

## 范围

- 德语使用 /de，保留现有路径和 slug。公共路由和语言选择器采用 public/frontend/locale.js 中的语言清单。账户、日记、分享、订阅与 API 仍使用同一套数据。
- lib/catalog-site.mjs 统一处理西语和德语的页面与词条，lib/locale-sites.mjs 注册各语言的文案、标题和渲染方法。新语言还要接入 app 路由、搜索别名、解读语言和配图校验。
- 静态内容来自 content/de，交互文案来自 public/frontend/german-copy.js。主题页整句翻译使用 [slug|词语] 标记，允许根据语法调整链接位置和词形。避免把含行内链接的句子拆开机翻。
- 德语称呼统一使用 du，金额保留美元，日期采用 de-DE。梦境原文、已保存报告和公开内容保留原语言。新报告根据输入语言生成。
- 站点地图分为 /de/sitemap.xml 的 68 个公共页面和 /de/dream-dictionary/sitemap.xml 的 503 个词条。登录、订阅、筛选结果和私有报告不列入。

## 离线验收

1. 运行 `npm test` 和 `npm run cf:production:build`。德语专项测试在 tests/german-site.test.mjs。
2. 使用 `node scripts/locales/es-preview.mjs` 启动仅监听本机的只读预览。该脚本同时支持所有语言，模拟会话并拦截真实的账户和推理请求。
3. 分别运行 `node scripts/locales/catalog-audit.mjs 3451 de`、`node scripts/locales/catalog-audit.mjs 3451 es` 和 `node scripts/locales/audit.mjs 3451`。检查 HTTP、站内链接、图片、语言标签、canonical、hreflang、结构化数据、重复标题与描述、索引指令和常见外语残留。
4. 在 390px 和 1280px 检查首页、订阅、词典、地图、画廊、火车站案例、登录、隐私、条款和联系页。重点核对试用日期、价格、配图入口、审核菜单、地图交互和语言切换返回地址。

本次采用本地离线初译和针对性改写。重点复核全部词条摘要、火车站案例、主题场景、权限和交易提示。自动检查只能发现部分语言问题，长尾正文仍需要持续语义抽检。没有向付费模型发送测试请求，也没有执行真实扣款。
