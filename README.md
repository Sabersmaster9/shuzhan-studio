# 舒展 Studio

[![Quality checks](https://github.com/Sabersmaster9/shuzhan-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/Sabersmaster9/shuzhan-studio/actions/workflows/ci.yml)

**v9 · 工作日身体报告与个性化课表**

[查看完整示例](https://shuzhan-studio.onrender.com/desk/sample) · [测评及排课规则](docs/studio-v9.md) · [规则测试](tests/unit/integrated.test.ts)

- 同一次测评覆盖工作方式、坐时、紧绷变化、工作影响、身体测量、睡眠与活动。测量值可跳过，也可主动带入最近一次的记录。
- 体感曲线只连接相邻回答。会员可回看最多八份测评，体重和腰围兼容独立身体测评，体感只对照同一部位。
- 课程调整为 5、10、15 分钟。可以在报告中核对排课依据，免费体验首节。会员权益和支付仍用模拟流程。

**v8 · 账户、运营后台与性能测量**

[用户端](https://shuzhan-studio.onrender.com/) · [账户](https://shuzhan-studio.onrender.com/account) · [运营工作台](https://shuzhan-studio.onrender.com/admin) · [使用与部署说明](docs/operations.md) · [性能测量原始记录](docs/evidence/benchmark-v8.json)

- 游客可注册保留当前进度，已有账户可以跨设备登录、改密和退出所有设备。后台按管理员、编辑、分析员分权。未授权访问工作台仅展示浏览器内的虚构样例。
- 内容管理可调整三节首页试练课的编排、上下架与问卷提示，支持版本恢复。既有问卷草稿与历史报告保持原版。
- 统计按测评创建日期分组，区分计时、打卡和模拟权益。模拟退款只处理当前开通订单。后台改动同步写入审计记录。
- 本地先运行 `npm test`，再单独执行 `npm run benchmark` 测量本地独立测试库的接口、查询计划和 Chromium 页面表现。公开网站不用于压测。

**v7 · 工作日轻运动**

[在线体验](https://shuzhan-studio.onrender.com/) · [五日课表](https://shuzhan-studio.onrender.com/desk/sample) · [设计依据与技术面演示](docs/studio-v7.md) · [协议](docs/api.md) · [数据约束](docs/schema.md)

首页可以直接试练三节课。定制流程通过 11 题了解工作环境、累计与连续坐时、走动习惯、现实阻碍和动作偏好。课程为 10、12 或 15 分钟，含热身、重点练习、放松和组间休息。首节免费，30 天演示权益提供五日课表、适用的替代版本、练习反馈和日历。模拟支付实付为零。

[排课逻辑](src/domain/course.ts) · [规则测试](tests/unit/course.test.ts) · [实库验证](tests/integration/api.test.ts) · [桌面和手机端测试](tests/e2e/work.spec.ts)。旧版 [短练测评 v6](docs/workday-research.md) 的草稿和已提交报告保留原内容。

### 独立的身体测评

支持匿名分步保存、进度恢复、服务端计算、免费摘要、模拟支付与完整报告；实际 PostgreSQL 集成测试验证并发和事务，Playwright 验证桌面与移动端的完整流程。

**身体报告 v5**　[在线测评](https://shuzhan-studio.onrender.com/) · [先看完整虚构报告](https://shuzhan-studio.onrender.com/sample) · [技术面演示与核算](docs/interview-v5.md) · [本地接口验收](docs/evidence/local-v5.json) · [数据库关系](docs/schema.md)

- 新建测评包含 8 项基础信息和 6 项选填。腰围、两种强度的有氧活动、力量训练、久坐和睡眠用于身体概况与行动提示。旧草稿沿用原题序。
- 体重情景可在同一张图上对照两种假设，拖动看同日差异，比较首末两个等长时间段。旧版报告保留提交时的快照。
- 确认时可选每次 10、20 或 30 分钟上限。单题修改直接回到确认页。摘要先给一个具体动作，完整报告提供首周分段练习、休息日、打卡与撤销、打印、能量拆解和交互曲线。
- 新计划版本 `week-v1` 与热量算法分开演进。快照按提交时的值读取，另外一张表记录每日状态。历史列表按提交时间和 UUID 翻页，测评归属、订阅、计划日和版本都由后端检查。
- 新增时长组合、并发打卡、旧版快照、同毫秒分页、失去网络响应后的恢复等测试。`npm test` 覆盖单元、生产构建、迁移、真实数据库 HTTP 和两个 Chromium 尺寸。

### 原始交付 v3

线上体验：**<https://shuzhan-studio.onrender.com/>**。Render Free + Supabase Oregon，支持完整测评与模拟支付；无真实扣费。空闲 15 分钟后首次访问可能需要约一分钟唤醒。

[验收记录](docs/acceptance.md)：v3 已完成本地、公网接口和线上浏览器验证；76 个单元测试、24 个集成测试和 16 个桌面/移动 E2E 均通过 [真实 CI](https://github.com/Sabersmaster9/shuzhan-studio/actions/runs/50992228102)。动态模型标准样例约 150 天，旧版报告保留约 132 天。

**评审从这里开始：[成果查看、手动体验、一键验收与交付清单](docs/reviewer-guide.md)。** 数据库关系见 [独立 Schema 图](docs/schema.md)，免费与完整响应见 [公开合成对比样例](docs/evidence)。

v3 增加每题相关的原创 SVG 场景、参数联动人物和填写反馈；“更有力量／保持好状态”允许较低目标体重，并保留服务端边界校验。已有 30 天模拟权益会直接解锁新报告，首页与报告页解释原因，并提供需要二次确认的全新演示身份入口。此前已完善切页草稿复用、准确加载文案、统一字体、动态情景估算及带来源的健康说明。已有报告保留原结果；选择“重新测评”可生成新模型报告。

## 本地启动

需要 Node.js 24、npm、Docker Desktop（或本机 PostgreSQL 17）。无需 Supabase 账号即可本地开发。

```sh
npm ci
cp .env.example .env
docker compose up -d --wait
npm run db:migrate
npm run dev
```

Windows PowerShell 使用 `Copy-Item .env.example .env` 代替 `cp`。打开 <http://localhost:3000>。Docker 数据卷持久保存本地数据；PostgreSQL 仅绑定本机 `127.0.0.1:54329`。首次启动会同时创建开发库 `shuzhan` 与测试库 `shuzhan_test`。

生产构建：`npm run build`，然后 `npm start`。构建不执行数据库迁移，也不自动填充演示数据。

## 一键测试与 CI

完成上面的依赖安装和数据库启动后，首次安装测试浏览器：

```sh
npx playwright install chromium
npm test
```

`npm test` 顺序执行单元测试、生产构建、测试数据库迁移、HTTP 集成测试和桌面/移动端 Chromium E2E，并自动启动及关闭 3101 端口测试服务。请保持该端口空闲。测试拒绝本机以外的数据库主机和非 `shuzhan_test` 数据库名；测试数据库连接由 `TEST_DATABASE_URL` 指定，默认使用 Compose 创建的本地测试库。

| 命令                       | 内容                                           |
| -------------------------- | ---------------------------------------------- |
| `npm run test:unit`        | 健康算法、输入约束、进度和权限映射，无需数据库 |
| `npm run test:integration` | 实际 HTTP + PostgreSQL；需先 `npm run build`   |
| `npm run test:e2e`         | 桌面和移动尺寸 Chromium；需先构建和安装浏览器  |
| `npm run lint`             | Next.js、React、TypeScript ESLint 检查         |
| `npm run typecheck`        | TypeScript strict 检查                         |
| `npm run format:check`     | 源码与文档格式检查                             |

[CI 配置](.github/workflows/ci.yml) 在 main push 和 pull request 时运行。[查看真实运行状态](https://github.com/Sabersmaster9/shuzhan-studio/actions)。GitHub Actions 使用独立 PostgreSQL service，无需线上数据库密钥，保留测试截图和失败 trace。徽章实时展示结果，不将未完成的运行标为通过。

### 为什么覆盖这些场景

- **算法正确性**：独立手算样例，BMI 分界值，参数上下界、缺失/错误类型、非有限值、目标方向矛盾、零体重变化、热量下限与预测范围。避免用函数自身生成期望值。
- **持久化**：乱序填写、重复提交、保留其他步骤、版本冲突、并发修改、并发创建草稿。恢复读取数据库，不依赖本地缓存假装持久化。
- **提交一致性**：不完整输入拒绝，重复提交唯一结果，保存与提交竞争时结果与输入快照一致。
- **访问控制**：缺失和撤销会话、访问其他用户记录、免费字段白名单、恢复接口与 HTML 不泄露付费字段、订阅到期降级。
- **支付**：重复事件、事件内容冲突、不同事件并发、不重复延长有效期、未提交/他人测评拒绝；通过测试库触发器故意让事件写入失败，验证订阅激活也一起回滚。
- **真实用户路径**：填写后关闭页面并恢复、刷新、免费摘要、模拟支付、完整报告、非法输入提示与保存失败重试；验证连续三步只读取一次进度、慢请求的中性加载文案、过期页面的冲突处理。

未覆盖：真实支付供应商与邮件（未集成），完整 Safari/Firefox 兼容组合、生产压测和网络长期故障（两天范围内优先核心行为）。移动 E2E 使用 Chromium 的手机尺寸模拟，不等于真实 iOS Safari 测试。线上验收范围和评审网络待确认项见 [验收记录](docs/acceptance.md)。

## 架构与数据库

Next.js App Router + TypeScript，Prisma 7 PostgreSQL 驱动适配器，Zod，Vitest，Playwright。界面使用原生 CSS 设计变量、随应用分发的 AI 生成 WebP 问卷插画和封面，无第三方字体与广告追踪请求。

```mermaid
flowchart LR
  UI[问卷与报告] --> HTTP[会话 / 校验 / HTTP 错误]
  HTTP --> Services[测评和订阅服务]
  Services --> Model[确定性健康模型]
  Services --> DB[(PostgreSQL)]
  Services --> DTO[免费 / 完整字段白名单]
  DTO --> UI
```

```mermaid
erDiagram
  users ||--o{ sessions : owns
  users ||--o{ assessments : completes
  assessments ||--o| assessment_results : produces
  assessment_results ||--o{ practice_checks : tracks
  users ||--o| subscriptions : has
  users ||--o{ payment_events : triggers
  assessments ||--o{ payment_events : references
```

`assessments` 的核心答案是枚举、整数和 Decimal 列，草稿允许为空；`assessment_results` 保存版本化的 JSONB 输入快照与计算报告。报告不用于大规模指标查询，JSONB 能将同一算法版本的完整结果作为一个原子值保存；若后续需要结果筛选与统计，可将 BMI、摄入量等提升为独立索引列。

`subscriptions` 是会员状态的唯一来源，用户表不重复存 `isPaid`。支付事件的 eventId 全局唯一。迁移包含范围检查、提交完整性、有效期检查，以及“同一用户的工位和身体测评各最多一个草稿”的部分唯一索引。Supabase 环境下全部业务表开启 RLS，不给浏览器角色直接读写权限，访问统一经过服务端。

- **增量保存**：请求指定一个问题组和 `expectedVersion`。事务锁定测评行，相同值安全重放；有变化时版本必须匹配，更新只影响该组并增加版本。冲突返回 409，界面要求载入最新答案并确认。
- **恢复**：从有效字段推导已完成步骤和首个缺失项。回退与修改不会抹去其他步骤。
- **提交**：与保存使用同一行锁，读取数据库答案；结果、输入版本和 submitted 状态在一个事务内写入。已提交测评不能再修改；重新测评创建新草稿，旧报告保留。
- **支付**：事务锁定用户行、去重事件、激活订阅、记录事件。相同事件的相同内容重放返回原结果，不同内容冲突；不同事件并发也不叠加仍有效的 30 天权益。
- **响应保护**：免费和完整 DTO 分别按字段白名单构造；HTML 只渲染公开外壳。结果、会话接口为 `private, no-store`，不进入共享缓存。

## API 与可重放支付

完整路径、错误结构和逐步 cURL 见 [API 文档](docs/api.md)。会话 Cookie 是访问凭证，sessionId 和 assessmentId 仅标识记录。不可用一个裸 sessionId 访问任意用户健康信息。

下面使用已有 Cookie jar 和已提交测评，重复执行同一事件不会改变订阅到期日：

```sh
curl -b cookies.txt -H 'Content-Type: application/json' \
  -X POST http://localhost:3000/pay \
  -d '{"eventId":"d38d6223-4597-4b23-bb62-29f61da35c63","assessmentId":"替换为自己的已提交测评UUID","planCode":"studio_30d"}'
```

`/pay` 是显式模拟支付接口，仅在 `DEMO_PAYMENTS_ENABLED=true` 时开放。它验证当前会话和测评归属，不验证真实支付供应商签名，不应用于生产收款。客户端不能指定会员状态、价格、有效期或另一个 userId。

创建一份已经付费的合成示例：

```sh
npm run db:seed
```

输出 sessionId 和 assessmentId，访问凭证保存在忽略文件 `.local/paid-demo.json`，不打印、不提交 Git。线上合成已支付示例已建立；其标识、认证调用方法与本地凭证位置由提交者通过私下交付清单提供。

## 演示模型的假设

新报告采用 `hall-response-demo-v3`，保留前两代历史报告的数值、日期和解释。选填信息只用于习惯解读，不参与基础代谢和体重变化计算。

1. BMI = kg / m²，在舍入前按 18.5、25、30 分区，接口和页面均显示两位小数。
2. Mifflin–St Jeor 基础代谢 = 10 × kg + 6.25 × cm − 5 × 年龄 + 系数（男性参数 +5，女性参数 −161）。
3. 活动系数为 1.2 / 1.375 / 1.55 / 1.725。运动频率只用于起步节奏，不再额外计算一次运动消耗。
4. 减重/增重摄入调整为估算维持热量的 15%，最多 400 kcal/天。减重演示下限为女性参数 1200、男性参数 1500 kcal/天。维持目标采用维持摄入。
5. 参考 [Hall 等的群体估算](<https://doi.org/10.1016/S0140-6736(11)60812-X>)，用一阶响应近似 `W(d) = W(0) + (调整量 / 24) × (1 − 2^(−d / 365))`。调整量为摄入估算减去初始维持量，单位 kcal/天。只近似长期变化和约一年达到长期变化量一半的规律，未模拟个人代谢、身体成分与水分。
6. 以 UTC 计算日为起点，最多推演 730 天。到目标后停止，末点截在目标。两年内未达到时保留趋势，日期留空。维持时只有起点，方向冲突时不画图。每条情景最多 27 个不同日期的采样点。

标准算例采用女性参数，30 岁、165 cm、70 → 65 kg、轻度活动。估计维持量 1953 kcal/天，模拟摄入 1660 kcal/天。新模型约 278 天，调整减半则两年内无法达到。前两代同一案例约为 132 天及 150 天。详见[独立反算和适用边界](docs/interview-v5.md)。

支持范围：18–80 岁、120–230 cm、35–250 kg，测量值最多一位小数。“轻盈一点”目标不能高于当前值，“更有力量”和“保持好状态”允许目标高于、低于或等于当前值；拒绝降至 BMI 18.5 以下的减重目标。这些是演示模型约束，不是健康或疾病诊断标准。

基础代谢公式参考：Mifflin et al., _A new predictive equation for resting energy expenditure in healthy individuals_, 1990, [PubMed](https://pubmed.ncbi.nlm.nih.gov/2305711/)。动态模型的边界参考 [NIH/NIDDK 研究说明](https://www.niddk.nih.gov/research-funding/at-niddk/labs-branches/laboratory-biological-modeling/integrative-physiology-section/research/body-weight-planner)，健康知识参考 [WHO 身体活动指南](https://www.who.int/publications/i/item/9789240015128)。本项目没有实现 NIH 完整模型，也未经临床验证；固定能量密度、阈值和起步运动分钟数仍是演示假设，不能当作个人处方或成效保证。

## 交互与加载

问卷在当前标签页内存中共享草稿。每步仍等待服务端保存成功，再复用响应中的新版本和答案进入下一步；预取下一路由，避免切页后再次读取同一进度。刷新或重新打开页面从 API 恢复，返回前台时重新验证；旧的读取响应不能覆盖较新的保存。草稿不放 localStorage，受保护报告始终重新请求服务端验证权限，结算也直接以报告接口的会员状态为准。

首页在进度查询期间仍可开始测评。通用加载使用“正在加载…”，写入使用“正在保存…”，生成与解锁报告分别显示对应动作。字体统一为系统中文无衬线字体，小插画为原创 SVG，不引入远程字体、图片请求或额外动画依赖。

这减少了应用自身的串行请求；跨境网络延迟和 Render Free 唤醒时间仍然存在，不把请求数量优化等同于所有网络环境下的固定提速百分比。

## 部署

配置见 [部署说明](docs/deployment.md)。应用已部署在 Render Node Web Service Oregon，数据库位于 Supabase Oregon，仓库含 `render.yaml`。数据库连接使用验证证书与主机名的 TLS；凭证仅在服务端环境变量中，不能使用 `NEXT_PUBLIC_` 前缀。主流程已通过公网验收；Render Free 的休眠和冷启动限制如上。

创建表的 migration 在受控部署阶段执行，不在每次请求或每次生产构建时重置数据库。数据库和函数尽量使用相近区域。正式提交前必须从评审所在网络验证公网链接以及整个流程。

## 当前边界

- 匿名会话创建后有效 30 天；清除 Cookie 或换设备无法恢复。会话令牌仅在 Cookie 中发送，数据库只存摘要，线上设置 Secure / HttpOnly / SameSite。
- 所有数据仍属于健康相关信息，演示推荐使用虚构资料。无姓名、邮箱、广告追踪；尚未提供自助删除和自动到期清理任务，清除 Cookie 不会清除数据库记录。
- 公网长期运营前需增加滥用限流、监控、数据保留/删除机制、真实认证与真实支付验证。本项目范围是可验证的匿名测评闭环。
- 使用参考站理解业务，不复制其源码、私有 API、素材或营销背书。实际观察与未验证项见 [参考流程记录](docs/reference-flow.md)。

AI 协作决策记录见 [协作复盘](docs/ai-retrospective.md)，由提交者在最终交付前校对。
