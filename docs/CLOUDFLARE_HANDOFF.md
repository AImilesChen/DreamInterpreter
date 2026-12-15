# Cloudflare 预发布交接 · 2026-12-15

**Workers + D1 已部署到受保护的预发布环境。外部服务和生产配置尚待验证。** 首发前端继续使用 Next.js 和既定视觉稿。OpenNext 生成 Worker 产物。Worker 统一提供页面、静态资源以及 D1 接口。Node.js 单机联调入口仍可用于回归验证。

[本地 Workers 预览](http://127.0.0.1:8787/) · [浏览器验证](cloudflare-proof/browser.json) · [预览访问保护](cloudflare-proof/access-gate.json) · [构建入口指纹](cloudflare-proof/artifact.json)

## 源码与版本

| 位置 | 用途 |
|---|---|
| `wrangler.jsonc` | Workers 入口、资产绑定、D1 绑定与每日清理。所含 UUID 只注册本地 D1 |
| `cloudflare/worker.mjs`、`cloudflare/api.mjs` | 同源入口、登录和生成限流、预发布访问保护、索引关闭 |
| `cloudflare/migrations/` | D1 初始表、登录令牌单次兑换及限流窗口，共三份版本化迁移 |
| `cloudflare/service.mjs`、`cloudflare/billing.mjs` | D1 会话、日记、额度、订单及支付事件 |
| `cloudflare/providers.mjs`、`backend/stripe-test.mjs` | OpenAI、Cloudflare Email Service 和 Stripe 沙箱适配。AI 和邮件适配根据已提供的项目候选配置启用 |
| `package-lock.json` | 固定 OpenNext 1.21.0 和 Wrangler 4.173.1 |

已经初始化本地 Git 工作区并创建 GitHub 仓库。发布范围排除了私密资料和本地数据库。推送和远端发布状态按实际命令及线上证据确认。远端预发布数据库已迁移，生产域名尚未切换。

## 本地复验

```powershell
npm ci
npm test
npm run cf:build
npm run cf:migrate:local
npm run cf:preview
```

本地联调可使用 `reader@example.test`、示例梦境和标明的本地付款模拟。可重复运行迁移，D1 保留已应用记录。本地预览与远端 D1 的 UUID 隔离。

- 16 项自动化检查通过，覆盖共享服务、D1 SQL 合同、权限、幂等、失败返还和供应商请求格式。
- Cloudflare 本地运行时已应用三份 D1 迁移，以真实绑定跑完桌面 1440px 和手机 390px 两条浏览器业务路径。验证首解、一次性登录、保存与修改日记、跨会话结果保护、月年付订单、失败重试、取消、退款申请和支持请求。外部 AI、邮件和 Stripe 交易未在这两条路径调用。
- 预发布运行模式在本地核对过。未认证访问首页、文章、静态脚本和会话接口均返回 401。认证后页面可打开，并返回禁止索引头。Webhook 使用独立验签。
- `npm run cf:dry-run` 通过，Wrangler 构建阶段读取 92 个静态资源。实测 Worker 上传包 gzip 约 1,040 KiB。dry-run 无远端部署及版本号。

## 远端预览发布顺序

1. 在已指定的 GitHub 公开仓库保存通过验证的源码。确认提交 SHA 后，使用同一份源码构建。源码中的测试工件只含虚构业务结果。忽略本地数据库、凭据、运行日志和生成目录。
2. 在 Cloudflare 授权会话中选择独立 staging Worker 和 D1。通过 `DREAM_STAGING_D1_ID` 引用该环境数据库，运行 `npm run cf:staging:config` 生成被忽略的 `.wrangler-staging.json`。带零 UUID 的本地配置禁止作为脚本的远端目标。
3. 在确认 staging 实际绑定后应用该库的迁移。为同一 Worker 在 Cloudflare Secrets 配置 `DREAM_PREVIEW_TOKEN` 和 `DREAM_RATE_LIMIT_SECRET`。预发布登录用户为 `preview`，密码为配置的高熵令牌。使用 24 个或更多的英文字母、数字、下划线或短横线。支付 Webhook 不需要预览密码，处理前必须通过签名验证。
4. 按配置添加 OpenAI、Cloudflare Email Service 与 Stripe 测试环境，运行 `npm run cf:staging:deploy`。记录提交、Worker 版本及预览 URL，用虚构梦境和测试卡走完真实供应商通路。随后按手册做产品、SEO、合规复核与独立 QA。
5. 完成项目方的上线审批后再确定生产配置、生产 D1、活动域名和真实支付。切换后在已批准的公网域名验证实际页面与 API，并记录版本回退路径。

### 凭据与配置

| 项目 | 远端设置 |
|---|---|
| 预发布 | 已授权的 Cloudflare 登录与独立 D1 ID。Secret `DREAM_PREVIEW_TOKEN`、`DREAM_RATE_LIMIT_SECRET`。后者至少 32 个字符。可设置固定 HTTPS 的 `DREAM_INTEGRATION_ORIGIN`，缺省取实际请求 URL |
| AI | 服务器 Secret `OPENAI_API_KEY`，已选模型 `DREAM_AI_MODEL`。未配置则接口报告不可用 |
| 邮件 | Cloudflare Email Service 发件地址 support@dreaminterpretation.online 完成发信域验证后，构建配置设置 DREAM_EMAIL_ENABLED=1 以绑定 AUTH_EMAIL。需要时以 `DREAM_STAFF_TEST_EMAILS` 指定已经验证邮箱的员工测试账户 |
| Stripe | 沙箱 `STRIPE_TEST_SECRET_KEY`、`STRIPE_TEST_WEBHOOK_SECRET`、两条经核对的 `STRIPE_TEST_MONTHLY_PRICE_ID` 和 `STRIPE_TEST_ANNUAL_PRICE_ID`。回调端点为 staging 的 `/api/webhooks/stripe` |
| 合规与统计 | 正式隐私条款、主体、退款、留存期及适用地区需确认。预发布维持 noindex 和空 Sitemap。GA4、GSC、Bing 与线上索引需在对应环境复核 |

生产部署、真实支付、正式 DNS 和公开发布仍待后续审批与验证。官方运行时参考为 [Cloudflare 上的 Next.js](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/)、[OpenNext Cloudflare](https://opennext.js.org/cloudflare/get-started) 和 [D1 数据库 API](https://developers.cloudflare.com/d1/worker-api/d1-database/)。

## 预发布自动化

GitHub Actions 在 main 更新时运行测试、OpenNext 构建和部署演练。启用自动部署前，在仓库 Actions secrets 单独配置 CLOUDFLARE_API_TOKEN、CLOUDFLARE_ACCOUNT_ID 和 DREAM_STAGING_D1_ID。先核对预发布 Worker、数据库迁移和现有运行时 Secrets，再设置仓库变量 DREAM_STAGING_ENABLED=1。自动化不改 DNS，不执行远端数据库迁移。已验证发信域后方可设置 DREAM_EMAIL_ENABLED=1。不要同时启用两个部署流水线。

正式环境启用索引并配置公开验证值后才可验证搜索后台。GA4 默认关闭，仅允许正式域名的词典和文章在明确同意后加载，排除带参数、片段、表单正文、解梦、账户及账单。启用之前在数据流关闭增强型自动测量，核对一次页面浏览及解梦入口点击，并检查撤回同意。预发布无统计流量。
