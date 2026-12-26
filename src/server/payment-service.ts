import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { paymentSchema } from "@/domain/assessment";
import { hasAccess, PLAN } from "@/domain/report";
import { db } from "./db";
import { ApiError } from "./http";

export async function processDemoPayment(userId: string, input: unknown) {
  if (process.env.DEMO_PAYMENTS_ENABLED !== "true")
    throw new ApiError(403, "DEMO_DISABLED", "此环境未开启模拟支付。");
  const { eventId, assessmentId, planCode } = paymentSchema.parse(input);
  const fingerprint = createHash("sha256")
    .update(JSON.stringify({ userId, assessmentId, planCode }))
    .digest("hex");
  try {
    return await db.$transaction(async (tx) => {
      // Serializes even distinct events for this user, avoiding double extension.
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
      const existing = await tx.paymentEvent.findUnique({ where: { eventId } });
      if (existing) {
        if (
          existing.userId !== userId ||
          existing.requestFingerprint !== fingerprint
        )
          throw new ApiError(
            409,
            "EVENT_CONFLICT",
            "这个支付事件已用于其他请求。",
          );
        if (existing.refundedAt)
          throw new ApiError(409, "REFUNDED", "该笔模拟订单已退款。");
        return existing.outcome;
      }
      const assessment = await tx.assessment.findFirst({
        where: { id: assessmentId, userId },
      });
      if (!assessment) throw new ApiError(404, "NOT_FOUND", "未找到这份测评。");
      if (assessment.status !== "submitted")
        throw new ApiError(409, "NOT_SUBMITTED", "请先生成报告。");
      const now = new Date();
      const previous = await tx.subscription.findUnique({ where: { userId } });
      const expiresAt = hasAccess(previous, now)
        ? previous!.currentPeriodEnd
        : new Date(now.getTime() + PLAN.durationDays * 86_400_000);
      if (!hasAccess(previous, now)) {
        await tx.subscription.upsert({
          where: { userId },
          create: {
            userId,
            planCode,
            status: "active",
            currentPeriodStart: now,
            currentPeriodEnd: expiresAt,
          },
          update: {
            planCode,
            status: "active",
            currentPeriodStart: now,
            currentPeriodEnd: expiresAt,
          },
        });
      }
      const outcome = {
        eventId,
        assessmentId,
        mode: "demo",
        subscription: { active: true, expiresAt: expiresAt.toISOString() },
      };
      await tx.paymentEvent.create({
        data: {
          eventId,
          userId,
          assessmentId,
          planCode,
          createdAt: now,
          granted: !hasAccess(previous, now),
          requestFingerprint: fingerprint,
          outcome,
        },
      });
      return outcome;
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    )
      throw new ApiError(409, "EVENT_CONFLICT", "这个支付事件已用于其他请求。");
    throw error;
  }
}
