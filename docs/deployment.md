# 部署与线上验收

> v6 发布前先对目标库执行 `npm run db:migrate`，用 `npx prisma migrate status` 确认五条迁移均已应用。待 CI 和 Render 部署完成后，检查 /desk/sample 的动作切换和 /sample 的两种体重情景，用新会话验收工位和身体两个流程。下方 2026-12-21 为 v3 历史记录。

线上地址：<https://shuzhan-studio.onrender.com/>。2026-12-21 已部署并完成主流程与接口验收，详见 [验收记录](acceptance.md)。本地使用 Docker PostgreSQL；测试环境使用独立的 shuzhan_test。

实际部署：保留 Supabase 美国俄勒冈项目，应用使用同区域 Render Free Node Web Service。Vercel 注册因手机验证码无法送达而受阻，未创建 Vercel 部署；业务代码和 GitHub CI 不依赖 Vercel。

## 实际配置：Render + Supabase

1. 用户在 <https://dashboard.render.com/register> 使用 GitHub 注册、完成必要验证，选择个人/免费方案；先进入控制台，无需另建数据库。能否要求额外验证以账号实际页面为准。
2. Supabase 的 Oregon 是数据库所在区域，不是账号国籍或注册限制；无需因为使用中国手机号或美国网络节点重建。
3. Codex 取得用户存入本地忽略文件的数据库连接配置后，验证连接、SSL 和目标项目，先执行迁移再部署。不将连接密码打印到聊天、日志或 Git。
4. 仓库根目录提供 `render.yaml`：Node 24、Oregon、Free Web Service、构建 `npm ci --include=dev && npm run build`、启动 `npm start -- --hostname 0.0.0.0`、健康检查 `/api/health`。Next.js 使用 Render 提供的 PORT。
5. Blueprint 初次创建只提示填写服务端 DATABASE_URL；APP_ORIGIN 从该服务的 RENDER_EXTERNAL_URL 引用。手动建服务时，代码也支持从 Render 自动提供的 RENDER_EXTERNAL_URL 验证请求来源，无需猜测尚未分配的域名。自定义域名启用后，按实际 HTTPS origin 更新 APP_ORIGIN。
6. 推荐给常驻 Node 服务使用 Connect 中复制的 Session pooler URI。pooler 主机不能只凭区域猜测，必须复制控制台的实际值。迁移使用 Direct connection，IPv4 网络可评估 Session pooler；不能使用 Transaction pooler 执行迁移。SSL 校验按供应商证书配置，不关闭证书验证。
7. Free 方案不支持 pre-deploy command 和 Shell；所以此配置不在每次启动时运行迁移，也不把迁移或 seed 混进 build。迁移由受控的本地部署步骤完成。
8. 自动部署等待关联提交的 CI 检查通过；配置文件本身的存在不代表已上线，仍需在 Render 控制台创建资源并执行完整公网验收。

Supabase 运行时连接串使用 `sslmode=verify-full`，并设置 `NODE_EXTRA_CA_CERTS=./certs/supabase-prod-ca-2021.crt`。仓库中的文件是从当前项目数据库设置下载的公开根证书，来源和指纹见 [证书说明](../certs/README.md)。本地 Prisma 迁移使用独立连接串参数 `sslmode=require&sslaccept=strict&sslcert=本机证书绝对路径`；不把这个本机路径复制到 Render。当前迁移已应用，线上合成已支付示例已创建。不要因重新部署重复 seed。

免费 Web Service 连续 15 分钟无入站访问会休眠，下次打开通常需要约一分钟唤醒。数据存储在 Supabase，不依赖 Render 临时磁盘。该冷启动会影响评审首屏，提交时要如实说明；如需无休眠实例，先核对当时价格，由用户决定是否付费。不要通过虚假或第三方身份资料绕过任何平台验证。

已核对的官方说明：

- [Render 部署 Next.js](https://render.com/docs/deploy-nextjs-app)
- [Render 免费实例限制](https://render.com/docs/free)
- [Render Blueprint 配置](https://render.com/docs/blueprint-spec)
- [Supabase 数据库连接方式](https://supabase.com/docs/guides/database/connecting-to-postgres)

## Supabase

1. 注册并创建免费项目，选择靠近应用函数的区域。项目名可用 `shuzhan-studio`，数据库密码由账号所有者保管。
2. 在 Connect 中取应用连接与迁移连接。Vercel 的连接方式要兼容平台网络；可使用 Supavisor 池化连接。Prisma 7 使用 pg 适配器，事务内的连接必须固定到同一 PostgreSQL 会话。
3. 将应用池化 URL 放 `DATABASE_URL`，可用于迁移的直接或 Session Pooler URL 放 `DIRECT_URL`。SSL 配置遵循供应商的验证方式，不以关闭证书验证来解决连接问题。
4. 执行 `npm run db:migrate`。已有迁移包含 RLS；确认浏览器 anon/authenticated 角色不能直接读写业务表。
5. 初次部署后执行合成示例 seed；不要在每次构建时自动 seed。

## 可选迁移到 Vercel

1. 将 GitHub 仓库导入为 Next.js 项目，Node.js 24，安装 `npm ci`，构建 `npm run build`，默认输出目录。
2. 配置服务端环境变量：

| 变量                    | 说明                                    |
| ----------------------- | --------------------------------------- |
| DATABASE_URL            | 应用 PostgreSQL 池化连接                |
| DIRECT_URL              | 受控迁移连接；不用于浏览器              |
| APP_ORIGIN              | 当前部署的确切 HTTPS origin，无末尾斜杠 |
| DEMO_PAYMENTS_ENABLED   | 本次评审部署设为 `true`                 |
| NEXT_TELEMETRY_DISABLED | 可设为 `1`                              |

3. Preview 与 Production 使用各自正确 origin。更换域名时同步 APP_ORIGIN，避免正常写操作被同源检查拒绝。
4. 保持评审地址无需 Vercel 登录即可访问。部署保护与域名设置由账号所有者按评审用途配置。
5. 先对数据库运行已提交迁移，再发布应用。不要运行 migrate reset 或使用测试数据库 seed 覆盖线上数据。

可选 Node 托管：设置 `NEXT_OUTPUT_STANDALONE=true` 构建，将 `.next/static`、`public` 复制进 `.next/standalone` 对应位置，运行 `node .next/standalone/server.js`，通过 HTTPS 反向代理访问。

## 后续发布验收清单

- 目标评审网络打开公网 URL，未登录托管平台也能访问；本次验收网络已通过，评审网络仍需提交者确认。
- 干净会话填写到第三步，刷新或关闭后回来；先前答案和恢复入口正确。
- 生成免费报告；Network 响应没有 details、热量、日期或曲线。
- 完成模拟支付，刷新后仍显示完整报告；再从独立会话确认不能访问原记录。
- 按 API 文档重放 `/pay`，确认到期时间不延长。
- 生成一份已支付合成 session，记录 sessionId、测评 id 与私下凭证交付方式。
- 记录 GitHub Actions 真实通过的运行链接；不能只贴配置文件冒充通过状态。
- README、演示资料和线上版本使用同一提交。
