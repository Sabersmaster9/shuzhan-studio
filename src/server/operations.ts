import { z } from "zod";
import type { NextRequest } from "next/server";
import { Prisma, type Session } from "@prisma/client";
import { db } from "./db";
import { audit, staff } from "./account";
import { ApiError, body, json } from "./http";
import { analytics } from "./analytics";
import { metrics } from "./metrics";
import { currentEdition, readEdition } from "./catalog";
import { initialCatalog, edition } from "@/domain/studio";
import { hasAccess } from "@/domain/report";
const conflict = () =>
  new ApiError(409, "STALE", "数据已有变化，请刷新后重试。");
const take = 20;
const query = z
  .object({
    page: z.coerce.number().int().min(1).max(10000).default(1),
    range: z.enum(["7", "30", "90"]).default("7"),
    q: z
      .string()
      .trim()
      .max(32)
      .regex(/^[0-9a-z_]*$/i)
      .default(""),
  })
  .strict();
async function listUsers(skip: number, q: string) {
  const where: Prisma.UserWhereInput = q
    ? { account: { username: { startsWith: q.toLowerCase() } } }
    : {};
  const rows = await db.user.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip,
    take: take + 1,
    select: {
      id: true,
      createdAt: true,
      account: { select: { role: true, username: true } },
      subscription: true,
      _count: { select: { assessments: true } },
      assessments: {
        take: 3,
        orderBy: { createdAt: "desc" },
        select: { schemaVersion: true, status: true, createdAt: true },
      },
    },
  });
  return {
    more: rows.length > take,
    items: rows.slice(0, take).map((r) => ({
      id: r.id,
      alias: r.account
        ? r.account.username.slice(0, 2) + "•••" + r.account.username.slice(-1)
        : "访客",
      role: r.account?.role ?? "guest",
      since: r.createdAt.toISOString(),
      count: r._count.assessments,
      active: hasAccess(r.subscription, new Date()),
      until: r.subscription?.currentPeriodEnd.toISOString() ?? null,
      recent: r.assessments.map((a) => ({
        date: a.createdAt.toISOString(),
        kind: a.schemaVersion,
        status: a.status,
      })),
    })),
  };
}
async function listOrders(skip: number, q: string) {
  const where: Prisma.PaymentEventWhereInput = q
    ? { user: { account: { username: { startsWith: q.toLowerCase() } } } }
    : {};
  const rows = await db.paymentEvent.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { eventId: "desc" }],
    skip,
    take: take + 1,
    select: {
      eventId: true,
      userId: true,
      createdAt: true,
      planCode: true,
      granted: true,
      refundedAt: true,
      user: { select: { subscription: true } },
      assessment: { select: { schemaVersion: true } },
    },
  });
  return {
    more: rows.length > take,
    items: rows.slice(0, take).map((r) => ({
      id: r.eventId,
      user: r.userId.slice(0, 8),
      kind: r.assessment.schemaVersion,
      created: r.createdAt.toISOString(),
      status: r.refundedAt
        ? "已退款"
        : r.granted
          ? "已开通"
          : r.user.subscription?.currentPeriodStart.getTime() ===
              r.createdAt.getTime()
            ? "历史开通"
            : "已记录",
      canRefund:
        r.granted &&
        !r.refundedAt &&
        hasAccess(r.user.subscription, new Date()) &&
        r.user.subscription?.currentPeriodStart.getTime() ===
          r.createdAt.getTime(),
    })),
  };
}
async function auditLog(skip: number) {
  const rows = await db.studioAudit.findMany({
    orderBy: { id: "desc" },
    skip,
    take: take + 1,
  });
  return {
    more: rows.length > take,
    items: rows.slice(0, take).map((r) => ({
      ...r,
      actor: r.actor.slice(0, 8),
      createdAt: r.createdAt.toISOString(),
    })),
  };
}
async function catalog() {
  const current = await currentEdition();
  const versions = await db.studioEdition.findMany({
    orderBy: { version: "desc" },
    take: 10,
    select: { version: true, createdAt: true },
  });
  return {
    ...current,
    history: versions.map((r) => ({
      version: r.version,
      date: r.createdAt.toISOString(),
    })),
  };
}
export type Panels = {
  overview: Awaited<ReturnType<typeof analytics>>;
  users: Awaited<ReturnType<typeof listUsers>>;
  orders: Awaited<ReturnType<typeof listOrders>>;
  audit: Awaited<ReturnType<typeof auditLog>>;
  content: Awaited<ReturnType<typeof catalog>>;
  health: ReturnType<typeof metrics>;
};
export async function operations(req: NextRequest, s: Session, tab: string) {
  const { userId } = s;
  if (req.method === "GET") {
    const { page, range, q } = query.parse(
      Object.fromEntries(req.nextUrl.searchParams),
    );
    const skip = take * (page - 1);
    await staff(
      db,
      s,
      tab === "overview" ? "analyst" : tab === "content" ? "editor" : "admin",
    );
    if (tab === "overview") return json(await analytics(Number(range)));
    if (tab === "health") return json(metrics());
    if (tab === "users") return json(await listUsers(skip, q));
    if (tab === "orders") return json(await listOrders(skip, q));
    if (tab === "audit") return json(await auditLog(skip));
    if (tab === "content") return json(await catalog());
  }
  if (req.method === "POST") {
    const input = await body(req);
    return json(
      await db.$transaction(async (tx) => {
        await staff(tx, s, tab === "content" ? "editor" : "admin", true);
        if (tab === "content") {
          const payload = z
            .union([
              z
                .object({
                  version: z.number().int().nonnegative(),
                  data: edition,
                })
                .strict(),
              z
                .object({
                  version: z.number().int().nonnegative(),
                  restore: z.number().int().nonnegative(),
                })
                .strict(),
            ])
            .parse(input);
          await tx.$queryRaw`SELECT pg_advisory_xact_lock(8465701)::text`;
          const current = await currentEdition(tx);
          if (current.version !== payload.version) throw conflict();
          const version = current.version + 1;
          const data =
            "restore" in payload
              ? payload.restore === 0
                ? initialCatalog
                : readEdition(
                    (
                      await tx.studioEdition.findUnique({
                        where: { version: payload.restore },
                      })
                    )?.data,
                  )
              : payload.data;
          await tx.studioEdition.create({ data: { version, data } });
          await audit(
            tx,
            userId,
            "restore" in payload
              ? "恢复版本 " + payload.restore
              : "发布课程与问卷",
            "v" + version,
          );
          return { version };
        }
        if (tab === "role") {
          const { id, role, previous } = z
            .object({
              id: z.uuid(),
              role: z.enum(["member", "editor", "analyst"]),
              previous: z.enum(["member", "editor", "analyst"]),
            })
            .strict()
            .parse(input);
          if (id === userId || previous === role) throw conflict();
          const changed = await tx.account.updateMany({
            where: { userId: id, role: previous },
            data: { role },
          });
          if (!changed.count) throw conflict();
          await tx.session.updateMany({
            where: { userId: id, revokedAt: null },
            data: { revokedAt: new Date() },
          });
          await audit(
            tx,
            userId,
            "角色 " + previous + " → " + role,
            id.slice(0, 8),
          );
          return { ok: true };
        }
        if (tab === "refund") {
          const { id } = z.object({ id: z.uuid() }).strict().parse(input);
          const p = await tx.paymentEvent.findUnique({
            where: { eventId: id },
          });
          if (!p?.granted) throw conflict();
          if (p.refundedAt) return { ok: true };
          await tx.$queryRaw`SELECT id FROM users WHERE id=${p.userId}::uuid FOR UPDATE`;
          const updated = await tx.paymentEvent.updateMany({
            where: { eventId: id, refundedAt: null },
            data: { refundedAt: new Date() },
          });
          if (!updated.count) return { ok: true };
          const sub = await tx.subscription.updateMany({
            where: {
              userId: p.userId,
              currentPeriodStart: p.createdAt,
              currentPeriodEnd: { gt: new Date() },
              status: "active",
            },
            data: { status: "inactive" },
          });
          if (!sub.count) throw conflict();
          await audit(tx, userId, "模拟退款", id.slice(0, 8));
          return { ok: true };
        }
        throw new ApiError(404, "NOT_FOUND", "未找到操作。");
      }),
    );
  }
  throw new ApiError(404, "NOT_FOUND", "未找到页面。");
}
