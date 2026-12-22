# 数据库关系与建模说明

![舒展 Studio 数据库 Schema](assets/schema.svg)

```mermaid
erDiagram
  users ||--o{ sessions : owns
  users ||--o{ assessments : completes
  assessments ||--o| assessment_results : produces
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
    enum goal
    enum sex
    int age
    decimal heightCm
    decimal weightKg
    decimal targetKg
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
