# 部署与线上验收

当前线上部署尚未完成。本地环境使用 Docker PostgreSQL；测试环境使用单独的 shuzhan_test。

## Supabase

1. 注册并创建免费项目，选择靠近应用函数的区域。项目名可用 `shuzhan-studio`，数据库密码由账号所有者保管。
2. 在 Connect 中取应用连接与迁移连接。Vercel 的连接方式要兼容平台网络；可使用 Supavisor 池化连接。Prisma 7 使用 pg 适配器，事务内的连接必须固定到同一 PostgreSQL 会话。
3. 将应用池化 URL 放 `DATABASE_URL`，可用于迁移的直接或 Session Pooler URL 放 `DIRECT_URL`。SSL 配置遵循供应商的验证方式，不以关闭证书验证来解决连接问题。
4. 执行 `npm run db:migrate`。已有迁移包含 RLS；确认浏览器 anon/authenticated 角色不能直接读写业务表。
5. 初次部署后执行合成示例 seed；不要在每次构建时自动 seed。

## Vercel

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

## 线上验收必须实际执行

- 目标评审网络打开公网 URL，未登录托管平台也能访问。
- 干净会话填写到第三步，刷新或关闭后回来；先前答案和恢复入口正确。
- 生成免费报告；Network 响应没有 details、热量、日期或曲线。
- 完成模拟支付，刷新后仍显示完整报告；再从独立会话确认不能访问原记录。
- 按 API 文档重放 `/pay`，确认到期时间不延长。
- 生成一份已支付合成 session，记录 sessionId、测评 id 与私下凭证交付方式。
- 记录 GitHub Actions 真实通过的运行链接；不能只贴配置文件冒充通过状态。
- README、演示资料和线上版本使用同一提交。
