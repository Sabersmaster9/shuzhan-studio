# 数据库关系与建模说明

下图为 v5 的关系。此前交付的 [v3 图](assets/schema.svg) 仅作历史对照。

```mermaid
erDiagram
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

关键数据库约束：每位用户最多一个 draft 的部分唯一索引、身体数据范围 CHECK、submitted 完整性 CHECK、会话/订阅日期检查、结果与 assessment 一对一、支付 eventId 全局唯一。所有业务表开启 RLS；浏览器角色没有直接读写权限，应用通过服务端检查会话与归属。

原始定义见 [Prisma Schema](../prisma/schema.prisma)；数据库不变量和 RLS 见 [初始迁移](../prisma/migrations/202612210001_initial/migration.sql)。图中为关键字段，完整创建/更新时间及索引以迁移为准。

## v5 的问卷兼容

[扩展问卷迁移](../prisma/migrations/202612260001_profile/migration.sql) 增加非空 JSONB 列 profile，默认空对象。第 1 版草稿保持空对象。第 2 版限定六个键，逐项约束数值范围与精度，允许显式 null。数据库在提交时检查键齐全和日、周总量。服务端在行锁内合并单项并校验版本，避免读改写丢失。提交后由报告快照提供解读，历史数据无需补填或重算。

## v4 的写入和读取

[练习迁移](../prisma/migrations/202612250001_practice/migration.sql) 新增可空的单次时间上限和独立打卡表。没有上限的旧草稿仍能提交。新提交在同一个事务中创建输入快照、含 week-v1 的报告、3 或 4 条打卡记录，并更新测评状态。历史快照没有计划时保留旧展示。

练习安排随报告冻结，打卡记录用 assessmentId 和 day 作复合主键，外键指向结果表唯一的 assessmentId。仅为实际练习日插入记录，写操作只允许更新已有记录。day 受 1–7 范围检查，version 非负，completedAt 为空表示未完成。删除测评时由外键级联。RLS 与初始迁移保持一致。

[历史索引](../prisma/migrations/202612250002_history/migration.sql) 先按 userId 和 status 限定集合，再按 submittedAt 和 id 排序。同毫秒提交使用 UUID 稳定排序。分页只取 6 行，用最后一行判断是否有下一页，不读取报告 JSON。
