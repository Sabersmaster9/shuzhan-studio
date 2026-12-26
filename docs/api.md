# HTTP API

基础 URL 为部署域名，开发时为 `http://localhost:3000`。所有写操作使用 `Content-Type: application/json`，浏览器必须同源；CLI 可以不带 Origin。请求上限 8 KiB。数值必须为 JSON number，拒绝数字字符串、布尔、未知字段与非有限值。仅明确可跳过的字段接受 null。

## 当前主流程 · 综合测评

使用 `POST /api/v1/assessments` 和 `{"schemaVersion":5}` 创建或恢复草稿，`GET /api/v1/me` 的 integratedDraft 与旧有三种草稿独立。所有页面通过 `PUT /api/v1/assessments/:id/steps/integrated` 保存单项，例如 `{"expectedVersion":3,"data":{"tension":[1,null,6,2]}}`。完整字段与类型见 [integrated.ts](../src/domain/integrated.ts)。更换 area 使旧的 tension 与 impact 失效，需要重新填写。选填页必须明确提交空值，缺键表示未作答。

仅在用户点击带入时读取 `GET /api/v1/measurements`。最近一份综合或独立身体测评如有测量值，返回 date 与 body，否则 body 为 null。沿用原提交、支付、练习和历史接口。综合报告 kind 为 course，summary.insights 包括本次分析，details.history 仅在权益有效时提供。详见 [综合报告说明](studio-v9.md)。

## 会话与错误

`POST /api/v1/sessions`，请求 `{}`。创建匿名用户并设置 HttpOnly Cookie，返回 `{sessionId}`；同一有效会话重复调用不会新建身份。Cookie 创建后 30 天过期。`GET /api/v1/me` 返回 sessionId、draft、latestReportId 与 subscription 摘要。

`POST /api/v1/sessions/fresh-demo`，请求必须严格为 `{ "confirm": true }`，仅在 `DEMO_PAYMENTS_ENABLED=true` 开放。创建新的匿名用户和会话，以 HttpOnly Cookie 替换当前浏览器身份，返回 201 与 `{sessionId}`。不删除旧数据、不撤销旧 Cookie、不复制订阅；旧凭据仍可读取原记录。网页提供二次确认，提示切换后原身份凭据不再由当前浏览器持有。此接口不是账户迁移或注销。

错误示例：

```json
{
  "error": {
    "code": "VERSION_CONFLICT",
    "message": "答案已在另一个页面更新。请载入最新答案后重试。",
    "requestId": "可关联到服务端最小错误日志的UUID"
  }
}
```

422 错误还含 `fieldErrors`，例如 `{ "data.age": ["..."] }`。HTTP 响应也包含 X-Request-Id。错误不返回 Cookie、数据库详情或堆栈。

| 状态      | 语义                                     |
| --------- | ---------------------------------------- |
| 200 / 201 | 成功、安全重放 / 创建或返回活动草稿      |
| 400       | 无效 JSON                                |
| 401       | 缺失、过期或撤销的会话                   |
| 403       | 跨源写入或模拟支付关闭                   |
| 404       | 资源不存在，或不属于当前用户；不区分二者 |
| 409       | 版本、状态或支付事件内容冲突             |
| 413 / 415 | 请求过大 / 不是 JSON 内容类型            |
| 422       | 字段、类型、范围或组合业务约束不符       |
| 500       | 未预期失败；事务回滚，返回通用错误       |

## 工位测评 v6

旧版短练入口以 `{"schemaVersion":3}` 创建测评。与身体测评各自最多一份活动草稿。GET /api/v1/me 在有工位草稿时附加 deskDraft，原 draft 只表示身体测评。工位草稿含 id、status、schemaVersion、version、answers。恢复到首个缺失的步骤，答完后进入确认页。写入、提交、解锁和打卡复用下文的相同路径。每步按相同名称发送单一字段，例如 `PUT /api/v1/assessments/:id/steps/space` 发送 `{"expectedVersion":2,"data":{"space":"chair"}}`。

| 步骤   | 取值                          |
| ------ | ----------------------------- |
| focus  | upper / legs / whole          |
| bout   | short / hour / long / unknown |
| space  | chair / roam                  |
| window | one / two / three             |
| cue    | meeting / task / water        |

五项均为必填枚举。报告含 kind=desk，免费 summary 提供第一天、时间、理由和工位调整提示。解锁后 details 增加 days、checkins、algorithmVersion。历史条目仅有 id、submittedAt、kind。完成打卡可以同时指定 routine，默认 regular。仅允许可离座计划选择 quiet，仅多于一分钟的计划允许 quick。相同结果重放不增加版本，不同版本的过期写入返回 409。撤销清空 routine。模拟权益在两类测评之间通用。

## 身体测评

- `POST /api/v1/assessments` 优先返回已有草稿，并发调用也只有一个身体测评草稿。新建时网页发送 `{"schemaVersion":2}`，旧客户端发送 `{}` 或显式版本 1。返回草稿包含版本 2 时使用 14 题，省略该字段时为 8 题。
- `GET /api/v1/assessments/:id`：自己的答案、version、completedSteps、nextStep、updatedAt。无计算或付费结果。
- `PUT /api/v1/assessments/:id/steps/:step`：保存一组答案。形如 `{"expectedVersion":0,"data":{"goal":"lose"}}`。
- `POST /api/v1/assessments/:id/submit`：形如 `{"expectedVersion":8}`。从数据库读取完整答案计算并持久化。重复提交同一已提交记录返回同一记录标识。
- `GET /api/v1/assessments/:id/result`：检查归属与订阅后返回免费或完整报告；未提交返回 409。

| step     | data 字段 | 合法值                                         |
| -------- | --------- | ---------------------------------------------- |
| goal     | goal      | `lose` / `maintain` / `gain`                   |
| sex      | sex       | `female` / `male`，仅作基础代谢公式参数        |
| age      | age       | 整数 18–80                                     |
| height   | heightCm  | 数字 120–230，最多一位小数                     |
| weight   | weightKg  | 数字 35–250，最多一位小数                      |
| target   | targetKg  | 数字 35–250，最终提交校验目标方向与 BMI 下限   |
| exercise | exercise  | `rarely` / `sometimes` / `regularly` / `often` |
| activity | activity  | `sedentary` / `light` / `moderate` / `active`  |

扩展问卷追加以下步骤。保存时使用同一 PUT 协议，例如 `{"expectedVersion":8,"data":{"waistCm":null}}` 表示跳过。零值是有效记录时会参与解读。提交时六步都要有值或明确跳过，expectedVersion 始终取上次响应。

| step     | data 字段       | 合法值（均可 null）  |
| -------- | --------------- | -------------------- |
| waist    | waistCm         | 35–220，最多一位小数 |
| moderate | moderateMinutes | 0–10080 整数         |
| vigorous | vigorousMinutes | 0–10080 整数         |
| strength | strengthDays    | 0–7 整数             |
| sitting  | sittingHours    | 0–24，最多一位小数   |
| sleep    | sleepHours      | 0–24，最多一位小数   |

每周两种活动时间之和上限 10080 分钟，日均坐姿与睡眠之和上限 24 小时。完整报告 details 可含 profile、pace 和 comparison。全部跳过时省略习惯报告，维持或无可用趋势时省略对照情景。日期为空时仍可能有两年趋势。旧版快照保留原字段。

`lose`（轻盈一点）只允许目标不高于当前体重；`gain`（更有力量）与 `maintain`（保持好状态）允许目标低于、等于或高于当前体重。枚举名称兼容历史记录，不代表必须增重或严格保持相同数值。所有向下调整的目标仍需满足目标 BMI ≥ 18.5；数值范围和精度不变。摄入与日期依据实际体重差估算，不预测力量、肌肉量或体脂。

允许草稿乱序保存。每次变更必须携带最新版本；相同已保存值重放无副作用，不增加版本。旧版本的新值返回 409；客户端应载入最新答案并让用户确认。后端在 submit 阶段统一检查跨字段约束。submitted 后不可原地修改，新测评产生新记录。

免费响应字段严格为 `assessmentId`、`access: preview`、`computedAt`、`summary`、`subscription`、`benefits`、`locked: true`。会员响应增加 `details`，其中包含热量、目标日期、曲线、建议和算法版本。免费响应中不存在 `details`，不会发送真实付费曲线供前端遮盖。

## 模拟支付

`POST /pay`：

```json
{
  "eventId": "d38d6223-4597-4b23-bb62-29f61da35c63",
  "assessmentId": "自己的已提交测评UUID",
  "planCode": "studio_30d"
}
```

需要本人有效会话。计划来自服务端固定配置：标价 ¥29、演示实付 ¥0、30 天、不自动续费。成功返回 eventId、assessmentId、`mode: demo` 和 `{subscription: {active, expiresAt}}`。

相同 eventId + 相同归属/测评/方案重放返回原结果；相同 eventId 改内容返回 409。不同事件同时支付也不延长仍有效的订阅。到期后用新事件可创建新一期；旧事件始终返回它原来处理的结果，不重新激活订阅。

## 完整 cURL 演示

以下为 Bash / Git Bash，依赖 `curl` 和 `jq`。PowerShell 请使用 `curl.exe`，或直接用项目页面。Cookie jar 是凭证，勿提交到仓库。

```bash
BASE=http://localhost:3000
curl -sS -c cookies.txt -H 'Content-Type: application/json' -d '{}' "$BASE/api/v1/sessions"
ASSESSMENT=$(curl -sS -b cookies.txt -H 'Content-Type: application/json' -d '{}' "$BASE/api/v1/assessments" | jq -r .id)
VERSION=0

save_step() {
  local step="$1" data="$2" response
  response=$(curl --fail-with-body -sS -b cookies.txt -X PUT \
    -H 'Content-Type: application/json' \
    -d "{\"expectedVersion\":$VERSION,\"data\":$data}" \
    "$BASE/api/v1/assessments/$ASSESSMENT/steps/$step") || return 1
  VERSION=$(echo "$response" | jq -r .version)
}

save_step goal '{"goal":"lose"}'
save_step sex '{"sex":"female"}'
save_step age '{"age":30}'
save_step height '{"heightCm":165}'
save_step weight '{"weightKg":70}'
save_step target '{"targetKg":65}'
save_step exercise '{"exercise":"sometimes"}'
save_step activity '{"activity":"light"}'

curl --fail-with-body -sS -b cookies.txt -H 'Content-Type: application/json' \
  -d "{\"expectedVersion\":$VERSION}" "$BASE/api/v1/assessments/$ASSESSMENT/submit"
curl -sS -b cookies.txt "$BASE/api/v1/assessments/$ASSESSMENT/result" | jq .

# 保持事件不变可反复调用，日期不会重复延长；新身份演示需换新 eventId。
EVENT_ID=$(node -e 'console.log(crypto.randomUUID())')
curl --fail-with-body -sS -b cookies.txt -H 'Content-Type: application/json' \
  -d "{\"eventId\":\"$EVENT_ID\",\"assessmentId\":\"$ASSESSMENT\",\"planCode\":\"studio_30d\"}" \
  "$BASE/pay"
curl -sS -b cookies.txt "$BASE/api/v1/assessments/$ASSESSMENT/result" | jq .
```

存活检查：`GET /api/health`，返回服务名与 ok，不暴露连接字符串或数据库结构。

## v4 可选时间和练习

必答项仍为原有八项。确认页可调用 `PUT /api/v1/assessments/:id/steps/time`，请求示例为 `{"expectedVersion":8,"data":{"sessionMinutes":10}}`。仅允许 10、20、30，或明确传 null 清除上限。和其他答案共用草稿版本，但不占用 completedSteps。恢复时，有值才返回顶层 sessionMinutes。提交时使用保存后返回的最新 version。

当报告含 week-v1 计划时，免费 summary 增加 firstPractice，只含 title、minutes（第一天总时段）和 cue（一个动作的提示）。会员 details 另含 activity、practice 和 checkins。practice.sessions 中 day 从 1 开始，未排练习的日子表示休息。每次由四段组成，minutes 包含休息，不能当成中高强度运动量。没有计划的旧快照不补字段、不重算。

`PUT /api/v1/assessments/:id/practice/:day` 写入期望状态，要求有效会话和订阅。请求 `{"expectedVersion":0,"completed":true}`，返回 `{"day":1,"version":1,"completedAt":"2026-12-25T10:00:00.000Z"}`。再次发送相同请求会返回现有结果。撤销请发送 `{"expectedVersion":1,"completed":false}`，成功后 version 为 2，completedAt 为 null。禁止客户端指定完成时间。每天的版本独立，和测评版本分开。

| 情况                                 | 返回                 |
| ------------------------------------ | -------------------- |
| 缺少有效会话                         | 401 SESSION_REQUIRED |
| 不是本人测评                         | 404 NOT_FOUND        |
| 本人但未解锁或已到期                 | 403 PLAN_LOCKED      |
| 已解锁但不是练习日，或旧报告没有计划 | 404 NO_PRACTICE      |
| 天数不在 1–7 内，或字段非法          | 422 VALIDATION_ERROR |
| 版本过旧，且要改变当前状态           | 409 VERSION_CONFLICT |

## v4 报告历史

`GET /api/v1/assessments` 每页最多 5 条，返回 `{items, next}`。仅查询当前用户已提交的测评，按 submittedAt 和 id 降序排列。每项仅包含 id、submittedAt、goal、weightKg、targetKg。下一页使用 `GET /api/v1/assessments?before=<next>`。next 为 null 表示到底。无效或重复的 before 参数返回 422，找不到属于本人的已提交游标返回 404。打开某条记录仍须重新获取 result。

## v7 工作日课程

创建测评传 `{"schemaVersion":4}`，读取 `GET /api/v1/me` 的可选 `courseDraft` 恢复进度。独立于身体测评 draft 与旧短练 deskDraft。逐步保存和提交仍使用原地址、expectedVersion 与单键 data。11 项枚举和值见 [course.ts](../src/domain/course.ts)。

daily 和 longest 是 0 到 1440 的整数分钟，允许显式 null 表示没留意。两项均已知时提交要求 longest ≤ daily。omit 用去重数组，空数组表示均可。length 使用字符串 10、12 或 15。提交保存 studio-workday-v2 快照。结果 kind 为 course，免费响应仅含第一节基础版本、摘要、课程标题和权益。

`PUT /api/v1/assessments/{id}/practice/{day}` 的 day 范围为 1 至 5。请求示例为 `{"expectedVersion":0,"completed":true,"routine":"quiet","effort":"hard"}`。routine 可选 regular、quiet、quick，分别为原课表、全坐姿和 10 分钟版。没有对应版本会返回 422。effort 可省略或选 light、right、hard。版本与内容不符返回 409，相同写入可安全重试。撤销时传新版本与 completed 为 false，同时清空 routine 和 effort。

## v8 账户与运营

统一前缀为 `/api/v1`。详见[工作台说明](operations.md)。

- POST account/register 和 account/login 接收 username、password。注册保留已有游客数据，登录使用已有账户。两者成功时写新 Cookie。GET me 对注册用户额外返回 account，包含 username、role 和短编号 code。
- POST account/password 接收 password、next。POST account/logout 支持空对象或 all 为 true。POST account/activate 需要当前密码 password 和单次授权码 code。
- POST signals 仅允许 home、trial、trialFinish 三种首页总量事件，以及附本人工作日 assessmentId 的 view、start、finish、checkout 事件。字段为 kind 和可选的 assessmentId。
- GET admin/overview 接受 range 为 7、30、90。GET admin/users、admin/orders、admin/audit 支持 page 从 1 开始，每页 20 条。前两者支持 q 按用户名开头查找。GET admin/health 返回当前进程的耗时统计和慢请求。GET admin/content 返回当前 version、data 和历史版本入口。
- POST admin/content 提交 version 加 data 或 restore 目标版本。POST admin/role 提交 id、previous、role，后两者仅限 member、editor 或 analyst。POST admin/refund 提交开通事件 id。修改操作在服务端检查权限和当前状态，冲突返回 409。匿名请求返回 401，角色不符返回 403。
