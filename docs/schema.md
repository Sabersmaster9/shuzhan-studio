# 数据库关系与建模说明

下图为 v9 的关系。此前交付的 [v3 图](assets/schema.svg) 仅作历史对照。

```mermaid
erDiagram
  users ||--o| accounts : registers
  accounts {
    uuid userId PK,FK
    varchar username UK
    varchar passwordHash
    varchar role
  }
  assessments ||--o{ signals : measures
  signals {
    uuid assessmentId PK,FK
    varchar kind PK
    date day PK
  }
  users ||--o{ sessions : owns
  users ||--o{ assessments : completes
  assessments ||--o| assessment_results : produces
  assessment_results ||--o{ practice_checks : tracks
  users ||--o| subscriptions : has
  users ||--o{ payment_events : triggers
  assessments ||--o{ payment_events : references
  users {
    uuid id PK
    timestamptz createdAt
  }
  sessions {
    uuid id PK
    uuid userId FK
    varchar64 tokenHash UK
    timestamptz expiresAt
    timestamptz revokedAt
  }
  assessments {
    uuid id PK
    uuid userId FK
    enum status
    int version
    int schemaVersion
    jsonb profile
    jsonb desk
    jsonb integrated
    jsonb course
    jsonb edition
    enum goal
    enum sex
    int age
    decimal heightCm
    decimal weightKg
    decimal targetKg
    smallint sessionMinutes
    enum exercise
    enum activity
    timestamptz submittedAt
  }
  assessment_results {
    uuid id PK
    uuid assessmentId FK,UK
    int inputVersion
    varchar40 algorithmVersion
    jsonb inputSnapshot
    jsonb report
    timestamptz computedAt
  }
  practice_checks {
    uuid assessmentId PK,FK
    smallint day PK
    varchar routine
    varchar effort
    timestamptz completedAt
    int version
  }
  subscriptions {
    uuid id PK
    uuid userId FK,UK
    enum status
    varchar40 planCode
    timestamptz currentPeriodStart
    timestamptz currentPeriodEnd
  }
  payment_events {
    boolean granted
    timestamptz refundedAt
    uuid id PK
    uuid eventId UK
    uuid userId FK
    uuid assessmentId FK
    varchar64 requestFingerprint
    jsonb outcome
    timestamptz createdAt
  }
```

测评的 draft/submitted 状态共用一张表，不另设草稿表。答案使用枚举、整数和 Decimal 列便于约束；结果采用 JSONB 原子快照，关联输入版本和算法版本。用户最多一个订阅记录，订阅状态与有效期是服务端权限判断的来源。

关键数据库约束：每位用户在工位、身体两类测评中各最多一个 draft 的部分唯一索引、身体数据范围 CHECK、submitted 完整性 CHECK、会话/订阅日期检查、结果与 assessment 一对一、支付 eventId 全局唯一。所有业务表开启 RLS；浏览器角色没有直接读写权限，应用通过服务端检查会话与归属。

原始定义见 [Prisma Schema](../prisma/schema.prisma)；数据库不变量和 RLS 见 [初始迁移](../prisma/migrations/202612210001_initial/migration.sql)。图中为关键字段，完整创建/更新时间及索引以迁移为准。

## v6 的工位测评

[工位迁移](../prisma/migrations/202612260002_desk/migration.sql) 在一个事务内创建两个部分唯一索引，替换旧的单草稿索引并调整提交检查。schemaVersion=3 的 desk 限定五个枚举键，不能携带身体字段。版本 1、2 保留原完整性要求，desk 必须为空。需要回退时先停用新流程并保留新记录，不能在已有双草稿和工位记录时直接恢复旧约束或旧版应用。

服务端在事务内建立 workday-v1 快照和五条打卡行。打卡版本与测评版本独立，routine 记录常规、座位或忙碌版。日历只保留通用提醒。汇总时长来自打卡对应的计划时长，服务端不采集计时器或相机数据。

## v5 的问卷兼容

[扩展问卷迁移](../prisma/migrations/202612260001_profile/migration.sql) 增加非空 JSONB 列 profile，默认空对象。第 1 版草稿保持空对象。第 2 版限定六个键，逐项约束数值范围与精度，允许显式 null。数据库在提交时检查键齐全和日、周总量。服务端在行锁内合并单项并校验版本，避免读改写丢失。提交后由报告快照提供解读，历史数据无需补填或重算。

## v4 的写入和读取

[练习迁移](../prisma/migrations/202612250001_practice/migration.sql) 新增可空的单次时间上限和独立打卡表。没有上限的旧草稿仍能提交。新提交在同一个事务中创建输入快照、含 week-v1 的报告、3 或 4 条打卡记录，并更新测评状态。历史快照没有计划时保留旧展示。

练习安排随报告冻结，打卡记录用 assessmentId 和 day 作复合主键，外键指向结果表唯一的 assessmentId。仅为实际练习日插入记录，写操作只允许更新已有记录。day 受 1–7 范围检查，version 非负，completedAt 为空表示未完成。删除测评时由外键级联。RLS 与初始迁移保持一致。

[历史索引](../prisma/migrations/202612250002_history/migration.sql) 先按 userId 和 status 限定集合，再按 submittedAt 和 id 排序。同毫秒提交使用 UUID 稳定排序。分页只取 6 行，用最后一行判断是否有下一页，不读取报告 JSON。

## v7 课程

[课程迁移](../prisma/migrations/202612260003_courses/migration.sql) 新增 assessments.course 与 practice_checks.effort。身体、旧短练和新课表各有独立的草稿部分唯一索引。课程 JSONB 的键、枚举、分钟边界、排除项及去重均受数据库检查，提交时还要满足 11 项齐全与最长坐时不超过全天总量。显式 JSON null 表示未知。反馈只能附在有完成时间和练习版本的记录上。

部署顺序为数据库先行，应用随后。已有新课程数据时继续保留新版读取逻辑和新增列，旧版应用无法正确解释第三个草稿槽及新版快照。

## v8 账户、发布和观察

[运营迁移](../prisma/migrations/202612260004_operations/migration.sql) 使用可选账户保留已有匿名用户的外键。studio_invites 保存授权摘要，login_budgets 计数，studio_editions 记录发布版本，studio_audit 保留操作记录。问卷创建时固定 edition 题面。signals 以课表、种类与日期为复合键，daily_counts 仅存每天的匿名总量。payment_events.granted 标记该事件是否授予权益，refundedAt 表示已退回。旧事件默认不具备退款资格。新增表通过服务端访问。

## v9 综合测评

[迁移脚本](../prisma/migrations/202612260005_integrated/migration.sql) 在单个事务内新增 assessments.integrated。版本 5 为每个用户保留一个独立草稿，历史版本 1 和 2 继续共享身体草稿，3 和 4 各有自己的草稿。新字段在旧版记录上默认为空对象。草稿允许分步保存，数据库检查键、枚举、数值范围、测量和活动对象结构、体感数组长度、动作排除去重。提交还要求 18 个键齐全、累计和连续坐时相容。

答案、分析快照与五条练习记录在同一次事务内提交。旧报告不会用新规则重新排课。趋势只读同一用户且不晚于当前报告的记录，同一毫秒按 UUID 排序。运营后台只汇总综合问卷每步的保存次数，不展示测量值或体感明细。
