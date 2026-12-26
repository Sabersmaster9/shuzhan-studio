BEGIN;
-- AlterTable
ALTER TABLE "assessments" ADD COLUMN     "edition" JSONB;

-- AlterTable
ALTER TABLE "payment_events" ADD COLUMN     "granted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "refundedAt" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "accounts" (
    "userId" UUID NOT NULL,
    "username" VARCHAR(32) NOT NULL,
    "passwordHash" VARCHAR(180) NOT NULL,
    "role" VARCHAR(12) NOT NULL DEFAULT 'member',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "studio_invites" (
    "digest" VARCHAR(64) NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "studio_invites_pkey" PRIMARY KEY ("digest")
);

-- CreateTable
CREATE TABLE "login_budgets" (
    "key" VARCHAR(64) NOT NULL,
    "until" TIMESTAMPTZ(3) NOT NULL,
    "attempts" INTEGER NOT NULL,

    CONSTRAINT "login_budgets_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "studio_audit" (
    "id" SERIAL NOT NULL,
    "actor" UUID NOT NULL,
    "action" VARCHAR(40) NOT NULL,
    "target" VARCHAR(60) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "studio_audit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "studio_editions" (
    "version" INTEGER NOT NULL,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "studio_editions_pkey" PRIMARY KEY ("version")
);

-- CreateTable
CREATE TABLE "signals" (
    "assessmentId" UUID NOT NULL,
    "kind" VARCHAR(16) NOT NULL,
    "day" DATE NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "signals_pkey" PRIMARY KEY ("assessmentId","kind","day")
);

-- CreateTable
CREATE TABLE "daily_counts" (
    "day" DATE NOT NULL,
    "kind" VARCHAR(16) NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "daily_counts_pkey" PRIMARY KEY ("day","kind")
);

-- CreateIndex
CREATE UNIQUE INDEX "accounts_username_key" ON "accounts"("username");

-- CreateIndex
CREATE INDEX "login_budgets_until_idx" ON "login_budgets"("until");

-- CreateIndex
CREATE INDEX "signals_day_idx" ON "signals"("day");

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "signals" ADD CONSTRAINT "signals_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "assessments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE accounts ADD CONSTRAINT valid_role CHECK (role IN ('member','editor','analyst','admin'));
ALTER TABLE payment_events ADD CONSTRAINT refund_requires_grant CHECK ("refundedAt" IS NULL OR granted);
ALTER TABLE signals ADD CONSTRAINT known_signal CHECK (kind IN ('view','start','finish','checkout'));
ALTER TABLE daily_counts ADD CONSTRAINT known_counter CHECK (kind IN ('home','trial','trialFinish'));
CREATE INDEX course_cohort_idx ON assessments("schemaVersion","createdAt");
CREATE INDEX "payment_events_assessmentId_idx" ON payment_events("assessmentId");
-- The application uses the owner connection. These tables are private to the server.
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE signals ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_counts ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio_editions ENABLE ROW LEVEL SECURITY;
ALTER TABLE login_budgets ENABLE ROW LEVEL SECURITY;
COMMIT;
