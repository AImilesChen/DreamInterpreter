# dreaminterpretation.online

首发前端使用 Next.js 16 和 React 19。构建脚本从 `docs/design/screens`、`docs/design/assets` 与 [页面路由](docs/design/system/routes.json) 同步审核过的 UI 源文件。

## 运行项目

需 Node.js 22 或更高版本。使用终端运行：

```powershell
npm ci
npm run dev -- --port 3014
```

在浏览器打开 [本地首页](http://127.0.0.1:3014/) 和 [设计状态目录](http://127.0.0.1:3014/ui-review)。本地演示的日记、会员等数据位于当前标签页的会话存储。请使用虚构内容。可在账户隐私页清除演示数据。

前后端联调运行 `npm run dev:integration`，打开 [本地联调页面](http://127.0.0.1:3016/)。联调版通过 HTTP 使用项目内独立的 SQLite 测试库，登录、解梦供应商和订单结果均有本地测试模式。

Cloudflare 目标运行时执行 `npm run cf:build`、`npm run cf:migrate:local`、`npm run cf:preview`，打开 [Workers + D1 预览](http://127.0.0.1:8787/)。[查看 Cloudflare 发布交接](docs/CLOUDFLARE_HANDOFF.md)

```powershell
npm test
npm run build
npm run start -- --port 3015
```

构建后的默认服务关闭演示分支。需要在构建后的服务走查演示时，在本机设置 DREAM_UI_DEMO=1，再启动服务。Cloudflare 预发布版本默认禁止索引。

## 工作目录

| 路径 | 用途 |
|---|---|
| app/ | App Router 路由、服务端呈现、HTML 元信息、robots 和 Sitemap |
| lib/ | 首发路由与演示开关 |
| public/frontend/ | 解梦交互、字典搜索、账户、日记和账单控制器，独立的本地演示数据适配 |
| scripts/sync-design.mjs | 将审核版 HTML/CSS 与资产转换为应用内可用的页面和资源 |
| docs/cloudflare-proof/ | Cloudflare 本地联调的浏览器与访问保护记录 |
