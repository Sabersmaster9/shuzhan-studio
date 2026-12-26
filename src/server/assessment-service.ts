import { Prisma, type Assessment } from "@prisma/client";
import {
  deskSchema,
  deskVersion,
  buildDesk,
  deskResult,
  routineSchema,
  type DeskDraft,
  type DeskPlan,
} from "@/domain/desk";
import { versionSchema } from "@/domain/assessment";
import { z } from "zod";
import {
  answerSchema,
  preferenceSchema,
  checkSchema,
  timeSchema,
  progress,
  profileSchema,
  extendedSteps,
  steps,
  stepSchema,
  submitSchema,
  type Answers,
  type AssessmentDTO,
  type DraftAnswers,
} from "@/domain/assessment";
import {
  ALGORITHM_VERSION,
  assessHealth,
  type HealthReport,
} from "@/domain/health";
import { hasAccess, publicReport } from "@/domain/report";
import { createPractice, practiceSchema } from "@/domain/practice";
import { db } from "./db";
import { ApiError } from "./http";

export const uuid = (id: string) => {
  if (!z.uuid().safeParse(id).success)
    throw new ApiError(404, "NOT_FOUND", "未找到这份测评。");
  return id;
};
export function answersOf(a: Assessment): DraftAnswers {
  const answers: DraftAnswers = profileSchema.partial().parse(a.profile);
  for (const s of steps) {
    const value = a[s.field as keyof Assessment];
    if (value !== null)
      Object.assign(answers, {
        [s.field]: value instanceof Prisma.Decimal ? value.toNumber() : value,
      });
  }
  return answers;
}
function deskDTO(a: Assessment): DeskDraft {
  return {
    id: a.id,
    status: a.status,
    version: a.version,
    schemaVersion: 3,
    answers: deskSchema.partial().parse(a.desk),
  };
}
export function assessmentDTO(a: Assessment): AssessmentDTO | DeskDraft {
  if (a.schemaVersion === 3) return deskDTO(a);
  const answers = answersOf(a);
  return {
    id: a.id,
    status: a.status,
    version: a.version,
    answers,
    ...(a.sessionMinutes === null
      ? {}
      : { sessionMinutes: timeSchema.parse(a.sessionMinutes) }),
    ...(a.schemaVersion === 2 ? { schemaVersion: 2 } : {}),
    ...progress(answers, a.schemaVersion),
    updatedAt: a.updatedAt.toISOString(),
  };
}
export async function ownedAssessment(userId: string, id: string) {
  const a = await db.assessment.findFirst({ where: { id: uuid(id), userId } });
  if (!a) throw new ApiError(404, "NOT_FOUND", "未找到这份测评。");
  return a;
}
export async function startAssessment(
  userId: string,
  schemaVersion: 1 | 2 | 3 = 1,
) {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
    const current = await tx.assessment.findFirst({
      where: {
        userId,
        status: "draft",
        schemaVersion: schemaVersion === 3 ? 3 : { not: 3 },
      },
    });
    if (current) return assessmentDTO(current);
    return assessmentDTO(
      await tx.assessment.create({ data: { userId, schemaVersion } }),
    );
  });
}
async function lockAssessment(
  tx: Prisma.TransactionClient,
  userId: string,
  id: string,
) {
  await tx.$queryRaw`SELECT id FROM assessments WHERE id = ${id}::uuid AND "userId" = ${userId}::uuid FOR UPDATE`;
  const a = await tx.assessment.findFirst({ where: { id, userId } });
  if (!a) throw new ApiError(404, "NOT_FOUND", "未找到这份测评。");
  return a;
}
export async function saveStep(
  userId: string,
  id: string,
  stepKey: string,
  input: unknown,
) {
  uuid(id);
  if (Object.hasOwn(deskSchema.shape, stepKey)) {
    const field = stepKey as keyof typeof deskSchema.shape;
    const { expectedVersion, data } = z
      .object({
        expectedVersion: versionSchema,
        data: z.object({ [field]: deskSchema.shape[field] }).strict(),
      })
      .strict()
      .parse(input);
    return db.$transaction(async (tx) => {
      const a = await lockAssessment(tx, userId, id);
      if (a.schemaVersion !== 3 || a.status !== "draft")
        throw new ApiError(409, "SCHEMA_MISMATCH", "请重新打开工位测评。");
      const answers = deskSchema.partial().parse(a.desk);
      if (answers[field] === data[field]) return deskDTO(a);
      if (a.version !== expectedVersion)
        throw new ApiError(
          409,
          "VERSION_CONFLICT",
          "另一页面已保存新答案，请重新载入。",
        );
      return deskDTO(
        await tx.assessment.update({
          where: { id },
          data: {
            desk: deskSchema.partial().parse({ ...answers, ...data }),
            version: { increment: 1 },
          },
        }),
      );
    });
  }
  const step = extendedSteps.find((s) => s.key === stepKey);
  if (!step && stepKey !== "time")
    throw new ApiError(404, "STEP_NOT_FOUND", "未找到这个步骤。");
  const { expectedVersion, data } = step
    ? stepSchema(step).parse(input)
    : preferenceSchema.parse(input);
  return db.$transaction(async (tx) => {
    const a = await lockAssessment(tx, userId, id);
    if (a.status !== "draft")
      throw new ApiError(
        409,
        "ALREADY_SUBMITTED",
        "这份报告已生成，请重新开始一份测评。",
      );
    if (a.schemaVersion === 3)
      throw new ApiError(409, "SCHEMA_MISMATCH", "工位测评不需要身体数据。");
    if (step?.optional && a.schemaVersion !== 2)
      throw new ApiError(409, "SCHEMA_MISMATCH", "此草稿沿用八题版本。");
    if (
      step
        ? answersOf(a)[step.field] === (data as DraftAnswers)[step.field]
        : a.sessionMinutes === data.sessionMinutes
    )
      return assessmentDTO(a);
    if (a.version !== expectedVersion)
      throw new ApiError(
        409,
        "VERSION_CONFLICT",
        "答案已在另一个页面更新。请载入最新答案后重试。",
      );
    const updated = await tx.assessment.update({
      where: { id },
      data: step?.optional
        ? {
            profile: profileSchema
              .partial()
              .parse({ ...profileSchema.partial().parse(a.profile), ...data }),
            version: { increment: 1 },
          }
        : { ...data, version: { increment: 1 } },
    });
    return assessmentDTO(updated);
  });
}
export async function submitAssessment(
  userId: string,
  id: string,
  input: unknown,
) {
  uuid(id);
  const { expectedVersion } = submitSchema.parse(input);
  return db.$transaction(async (tx) => {
    const a = await lockAssessment(tx, userId, id);
    if (a.status === "submitted")
      return { assessmentId: id, status: "submitted" as const };
    if (a.version !== expectedVersion)
      throw new ApiError(
        409,
        "VERSION_CONFLICT",
        "答案已更新，请检查最新答案后重新提交。",
      );
    if (a.schemaVersion === 3) {
      const answers = deskSchema.parse(a.desk);
      const plan = buildDesk(answers);
      const now = new Date();
      await tx.assessmentResult.create({
        data: {
          assessmentId: id,
          inputVersion: a.version,
          inputSnapshot: answers,
          algorithmVersion: deskVersion,
          report: plan,
          computedAt: now,
          checkins: { create: plan.days.map(({ day }) => ({ day })) },
        },
      });
      await tx.assessment.update({
        where: { id },
        data: { status: "submitted", submittedAt: now },
      });
      return { assessmentId: id, status: "submitted" as const };
    }
    if (a.schemaVersion === 2) profileSchema.parse(a.profile);
    const answers = answerSchema.parse(answersOf(a));
    const now = new Date();
    const report = assessHealth(answers, now);
    const practice = createPractice(
      answers,
      timeSchema.nullable().parse(a.sessionMinutes),
    );
    report.weeklyMinutes = practice.sessions.reduce((n, s) => n + s.minutes, 0);
    const snapshot =
      a.sessionMinutes === null
        ? answers
        : { ...answers, sessionMinutes: a.sessionMinutes };
    await tx.assessmentResult.create({
      data: {
        assessmentId: id,
        inputVersion: a.version,
        inputSnapshot: snapshot,
        checkins: { create: practice.sessions.map(({ day }) => ({ day })) },
        algorithmVersion: ALGORITHM_VERSION,
        report: { ...report, practice } as Prisma.InputJsonObject,
        computedAt: now,
      },
    });
    await tx.assessment.update({
      where: { id },
      data: { status: "submitted", submittedAt: now },
    });
    return { assessmentId: id, status: "submitted" as const };
  });
}
export async function getResult(userId: string, id: string) {
  await ownedAssessment(userId, id);
  const [result, sub] = await Promise.all([
    db.assessmentResult.findUnique({
      where: { assessmentId: id },
      include: { checkins: { orderBy: { day: "asc" } } },
    }),
    db.subscription.findUnique({ where: { userId } }),
  ]);
  if (!result)
    throw new ApiError(409, "NOT_SUBMITTED", "请先完成测评并生成报告。");
  if (result.algorithmVersion === deskVersion)
    return deskResult(
      id,
      result.report as unknown as DeskPlan,
      {
        active: hasAccess(sub, new Date()),
        expiresAt: sub?.currentPeriodEnd.toISOString() ?? null,
      },
      result.computedAt.toISOString(),
      result.checkins.map(checkDTO),
    );
  return publicReport(
    id,
    result.inputSnapshot as unknown as Answers,
    result.report as unknown as HealthReport,
    result.computedAt.toISOString(),
    {
      active: hasAccess(sub, new Date()),
      expiresAt: sub?.currentPeriodEnd.toISOString() ?? null,
    },
    result.algorithmVersion,
    practiceSchema
      .optional()
      .parse((result.report as Prisma.JsonObject).practice),
    result.checkins.map(checkDTO),
  );
}
export async function me(userId: string, sessionId: string) {
  const [draft, desk, last, sub] = await Promise.all([
    db.assessment.findFirst({
      where: { userId, status: "draft", schemaVersion: { not: 3 } },
    }),
    db.assessment.findFirst({
      where: { userId, status: "draft", schemaVersion: 3 },
    }),
    db.assessment.findFirst({
      where: { userId, status: "submitted" },
      orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
      select: { id: true },
    }),
    db.subscription.findUnique({ where: { userId } }),
  ]);
  return {
    sessionId,
    ...(desk ? { deskDraft: deskDTO(desk) } : {}),
    draft: draft ? assessmentDTO(draft) : null,
    latestReportId: last?.id ?? null,
    subscription: {
      active: hasAccess(sub, new Date()),
      expiresAt: sub?.currentPeriodEnd.toISOString() ?? null,
    },
  };
}

function checkDTO({
  day,
  version,
  completedAt,
  routine,
}: {
  routine?: string | null;
  day: number;
  version: number;
  completedAt: Date | null;
}) {
  return {
    day,
    version,
    ...(routine ? { routine: routineSchema.parse(routine) } : {}),
    completedAt: completedAt?.toISOString() ?? null,
  };
}

export async function setPracticeCheck(
  userId: string,
  id: string,
  dayKey: string,
  input: unknown,
) {
  uuid(id);
  const day = Number(
    z
      .string()
      .regex(/^[1-7]$/)
      .parse(dayKey),
  );
  return db.$transaction(async (tx) => {
    const a = await lockAssessment(tx, userId, id);
    const desk = a.schemaVersion === 3;
    const check = desk
      ? checkSchema.extend({ routine: routineSchema.optional() }).parse(input)
      : checkSchema.parse(input);
    const { completed, expectedVersion } = check;
    const routine =
      desk && completed
        ? routineSchema.parse(
            "routine" in check ? (check.routine ?? "regular") : "regular",
          )
        : null;
    if (desk && routine) {
      const context = deskSchema.parse(a.desk);
      if (
        (routine === "quiet" && context.space === "chair") ||
        (routine === "quick" && context.window === "one")
      )
        throw new ApiError(422, "INVALID_ROUTINE", "该计划不包含这个版本。");
    }
    const subscription = await tx.subscription.findUnique({
      where: { userId },
    });
    const now = new Date();
    if (!hasAccess(subscription, now))
      throw new ApiError(403, "PLAN_LOCKED", "请重新查看当前报告和解锁状态。");
    const where = { assessmentId_day: { assessmentId: id, day } };
    const current = await tx.practiceCheck.findUnique({ where });
    if (!current)
      throw new ApiError(404, "NO_PRACTICE", "这一天没有安排练习。");
    // The lock covers read, comparison and update. A retry never toggles a completed session off.
    if (
      Boolean(current.completedAt) === completed &&
      current.routine === routine
    )
      return checkDTO(current);
    if (current.version !== expectedVersion)
      throw new ApiError(
        409,
        "VERSION_CONFLICT",
        "其他页面已修改进度，请重新载入后确认。",
      );
    return checkDTO(
      await tx.practiceCheck.update({
        where,
        data: {
          completedAt: completed ? now : null,
          routine,
          version: { increment: 1 },
        },
      }),
    );
  });
}

// Keep the cursor scoped to the same owner. The UUID breaks millisecond ties.
export async function reportHistory(userId: string, before?: string) {
  const scope = { userId, status: "submitted" as const };
  let boundary: Prisma.AssessmentWhereInput = {};
  if (before) {
    const anchor = await db.assessment.findFirst({
      where: { ...scope, id: uuid(before) },
      select: { submittedAt: true },
    });
    if (!anchor?.submittedAt)
      throw new ApiError(404, "NOT_FOUND", "找不到这条历史记录。");
    boundary = {
      OR: [
        { submittedAt: { lt: anchor.submittedAt } },
        { submittedAt: anchor.submittedAt, id: { lt: before } },
      ],
    };
  }
  const pageSize = 5;
  const rows = await db.assessment.findMany({
    where: { ...scope, ...boundary },
    orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
    take: pageSize + 1,
    select: {
      id: true,
      submittedAt: true,
      schemaVersion: true,
      goal: true,
      weightKg: true,
      targetKg: true,
    },
  });
  return {
    items: rows.slice(0, pageSize).map((row) =>
      row.schemaVersion === 3
        ? {
            id: row.id,
            submittedAt: row.submittedAt!.toISOString(),
            kind: "desk" as const,
          }
        : {
            id: row.id,
            submittedAt: row.submittedAt!.toISOString(),
            goal: row.goal!,
            weightKg: row.weightKg!.toNumber(),
            targetKg: row.targetKg!.toNumber(),
          },
    ),
    next: rows.length > pageSize ? rows[pageSize - 1].id : null,
  };
}
