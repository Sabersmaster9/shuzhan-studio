import { Prisma, type Assessment } from "@prisma/client";
import { z } from "zod";
import {
  answerSchema,
  progress,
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
import { db } from "./db";
import { ApiError } from "./http";

export const uuid = (id: string) => {
  if (!z.uuid().safeParse(id).success)
    throw new ApiError(404, "NOT_FOUND", "未找到这份测评。");
  return id;
};
export function answersOf(a: Assessment): DraftAnswers {
  const answers: DraftAnswers = {};
  for (const s of steps) {
    const value = a[s.field];
    if (value !== null)
      Object.assign(answers, {
        [s.field]: value instanceof Prisma.Decimal ? value.toNumber() : value,
      });
  }
  return answers;
}
export function assessmentDTO(a: Assessment): AssessmentDTO {
  const answers = answersOf(a);
  return {
    id: a.id,
    status: a.status,
    version: a.version,
    answers,
    ...progress(answers),
    updatedAt: a.updatedAt.toISOString(),
  };
}
export async function ownedAssessment(userId: string, id: string) {
  const a = await db.assessment.findFirst({ where: { id: uuid(id), userId } });
  if (!a) throw new ApiError(404, "NOT_FOUND", "未找到这份测评。");
  return a;
}
export async function startAssessment(userId: string) {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
    const current = await tx.assessment.findFirst({
      where: { userId, status: "draft" },
    });
    if (current) return assessmentDTO(current);
    return assessmentDTO(await tx.assessment.create({ data: { userId } }));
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
  const step = steps.find((s) => s.key === stepKey);
  if (!step) throw new ApiError(404, "STEP_NOT_FOUND", "未找到这个步骤。");
  const { expectedVersion, data } = stepSchema(step).parse(input);
  return db.$transaction(async (tx) => {
    const a = await lockAssessment(tx, userId, id);
    if (a.status !== "draft")
      throw new ApiError(
        409,
        "ALREADY_SUBMITTED",
        "这份报告已生成，请重新开始一份测评。",
      );
    if (answersOf(a)[step.field] === data[step.field]) return assessmentDTO(a);
    if (a.version !== expectedVersion)
      throw new ApiError(
        409,
        "VERSION_CONFLICT",
        "答案已在另一个页面更新。请载入最新答案后重试。",
      );
    const updated = await tx.assessment.update({
      where: { id },
      data: { ...data, version: { increment: 1 } },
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
    const answers = answerSchema.parse(answersOf(a));
    const now = new Date();
    const report = assessHealth(answers, now);
    await tx.assessmentResult.create({
      data: {
        assessmentId: id,
        inputVersion: a.version,
        inputSnapshot: answers,
        algorithmVersion: ALGORITHM_VERSION,
        report: report as unknown as Prisma.InputJsonObject,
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
    db.assessmentResult.findUnique({ where: { assessmentId: id } }),
    db.subscription.findUnique({ where: { userId } }),
  ]);
  if (!result)
    throw new ApiError(409, "NOT_SUBMITTED", "请先完成测评并生成报告。");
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
  );
}
export async function me(userId: string, sessionId: string) {
  const [draft, last, sub] = await Promise.all([
    db.assessment.findFirst({ where: { userId, status: "draft" } }),
    db.assessment.findFirst({
      where: { userId, status: "submitted" },
      orderBy: { createdAt: "desc" },
    }),
    db.subscription.findUnique({ where: { userId } }),
  ]);
  return {
    sessionId,
    draft: draft ? assessmentDTO(draft) : null,
    latestReportId: last?.id ?? null,
    subscription: {
      active: hasAccess(sub, new Date()),
      expiresAt: sub?.currentPeriodEnd.toISOString() ?? null,
    },
  };
}
