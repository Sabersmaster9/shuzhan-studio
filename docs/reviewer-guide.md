# 评审与提交指南

提交者：欧为。产品：舒展 Studio。

## 先看成果

- [线上完整体验](https://shuzhan-studio.onrender.com/)：无需托管平台登录，八步测评、免费摘要、模拟支付和完整报告。
- [GitHub 仓库](https://github.com/Sabersmaster9/shuzhan-studio)：源码、迁移、测试、README 和 lockfile。
- [GitHub Actions](https://github.com/Sabersmaster9/shuzhan-studio/actions)：查看提交对应的真实通过结果与 E2E 附件。
- [API 文档](api.md)、[Schema 图](schema.md)、[AI 协作复盘](ai-retrospective.md)、[验收记录](acceptance.md)。

线上使用 Render Free；空闲 15 分钟后首次加载可能需要约一分钟，期间平台可能返回临时 503。请等待后重试。该限制不影响数据库中的已保存记录。

## 三分钟手动体验

1. 在首页底部选择“用全新演示身份体验免费到解锁流程”，阅读并确认后从头开始；也可以使用新的无痕窗口。可使用虚构资料：轻盈一点、女性参数、30 岁、165 cm、70 kg、目标 65 kg、偶尔运动、轻度活动。
2. 完成前三步后关闭标签页，在同一个无痕窗口重新打开首页，点击继续，应回到身高步骤。不要关闭整个无痕窗口，否则 Cookie 可能被清除。
3. 完成问卷并生成免费报告，应看到 BMI 25.7 和目标摘要；免费 API 响应不含 details、热量、日期或曲线。
4. 进入完整报告方案，点击“模拟支付并解锁”，不会扣款。完整报告应显示摄入量估算 1660 kcal/天、基础代谢 1420、约 150 天、13 个趋势点，模型为 `mifflin-dynamic-demo-v2`。
5. 刷新报告，解锁状态和结果保持。独立无痕会话没有原凭证，不能只靠测评 ID 读取报告。

已模拟支付的身份在 30 天有效期内重新测评会直接显示完整报告，这是订阅权益的预期行为；页面会显示原因。要重新看付费界面，请使用全新演示身份入口。也可选“更有力量”或“保持好状态”，填写 70 → 65 kg，目标步骤应提示可以继续，最终估算仍按减重情景。

已有报告保存的是生成时的模型；如看到 v1 静态估算，请选择“重新测评”生成新报告。

## 一键复核公网接口

在 Node.js 24 环境下载仓库后，无需数据库密钥、无需本地 PostgreSQL 即可执行：

```sh
node scripts/verify-live.mjs --base-url https://shuzhan-studio.onrender.com --create-demo-records --out .local/reviewer-check
```

该命令会创建三个合成身份、三份完整测评和两个模拟支付事件，不会重置或删除数据库。它检查保存恢复、免费字段白名单、他人记录隔离、支付幂等、v2 模型和跨源拦截；任一失败以非零状态退出。只有健康检查会等待冷启动，写操作不会自动重试。

`.local/reviewer-check/evidence.json` 为验收摘要，`preview.json` 和 `full.json` 可并排比较字段；`paid-session.json` 含新合成用户的私密 Cookie，不能公开提交。

## 本地完整测试

本地需要 Node.js 24、Docker Desktop 或 PostgreSQL。仓库根目录执行：

```sh
npm ci
cp .env.example .env
docker compose up -d --wait
npm run db:migrate
npx playwright install chromium
npm test
npm run lint
npm run typecheck
npm run format:check
```

PowerShell 将复制命令换成 `Copy-Item .env.example .env`；若已有自己的 `.env`，先检查它，不覆盖已有配置。`npm test` 只允许本机的 `shuzhan_test` 测试库，禁止使用线上数据库。预期为 76 单测、24 集成、16 E2E，通过后可用 `npx playwright show-report` 查看报告。

## 提交哪些内容

推荐邮件正文给出线上 URL、GitHub、通过的 CI 链接，并附命名为 `【欧为】_全栈挑战_YYYYMMDD` 的 Word 交付说明。v3 私下交付包只提供可编辑 DOCX，不含 PDF；Word 内包含 API、Schema、AI 复盘与测试说明。附件中的 README、Schema、API 和复盘均可通过仓库链接阅读，无需打包 node_modules。

| 题目交付项                | 位置或交付方式                                   |
| ------------------------- | ------------------------------------------------ |
| 完整可演示的公网 URL      | 线上体验链接                                     |
| `/pay` 可重放调用         | `docs/api.md` 与私下评审凭证说明中的 curl 命令   |
| 已支付测试 sessionId      | 私下评审凭证说明，同时提供限定合成用户的 Cookie  |
| GitHub、README、API       | 仓库根目录与 `docs/api.md`                       |
| 自动化测试、一键运行与 CI | `tests/`、`npm test`、`.github/workflows/ci.yml` |
| 数据库 Schema 图          | `docs/schema.md`、`docs/assets/schema.svg`       |
| AI 使用复盘               | `docs/ai-retrospective.md`                       |

演示 Cookie 只给招聘方评审，数据库密码、Supabase 管理密钥、`.env` 和整个 `.local` 目录均不提交。交付包只包含明确列出的合成演示凭证，不包含个人真实资料。

## 当前限制与后续重点

本项目是健康估算与模拟支付演示，未经临床验证。未集成真实收款，不提供医疗或营养处方。手机测试为 Chromium 尺寸模拟；实际 iOS Safari、Firefox、长期压测未全面验证。

进一步打磨优先考虑常驻或更近区域的托管、真实设备与无障碍走查、自助删除/保留期限、限流和监控。它们不应替代本次要求的版本同步、测试证据和清楚的交付说明。
