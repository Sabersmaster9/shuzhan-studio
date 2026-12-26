import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { type Prisma, type Session } from "@prisma/client";
import { type NextRequest } from "next/server";
import { z } from "zod";
import { db } from "./db";
import { ApiError, body, json } from "./http";
import { findSession, COOKIE, tokenHash, requireSession } from "./session";
const password = z.string().min(12).max(128);
const credentials = z
  .object({
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z][a-z0-9_]{3,31}$/),
    password,
  })
  .strict();
const authFail = () =>
  new ApiError(401, "LOGIN_FAILED", "用户名或密码不正确。");
const denied = () => new ApiError(403, "FORBIDDEN", "当前账号没有此权限。");
export const identity = { username: true, role: true } as const;
function derive(value: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      value,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 48 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
}
async function encode(value: string) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + (await derive(value, salt)).toString("hex");
}
async function verify(value: string, stored?: string) {
  const [salt, hash] = stored?.split(":") ?? ["0".repeat(32), "0".repeat(128)];
  const same = timingSafeEqual(
    await derive(value, salt),
    Buffer.from(hash, "hex"),
  );
  if (!same || !stored) throw authFail();
}
// Atomic shared limits, including across application restarts. No raw login names in counters.
async function limit(key: string, budget: number, seconds: number) {
  const [{ attempts }] = await db.$queryRaw<
    { attempts: number }[]
  >`INSERT INTO login_budgets(key,until,attempts)
 VALUES(${tokenHash(key)},now()+make_interval(secs=>${seconds}::int),1)
 ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN login_budgets.until<now() THEN 1 ELSE login_budgets.attempts+1 END,
 until=CASE WHEN login_budgets.until<now() THEN excluded.until ELSE login_budgets.until END RETURNING attempts`;
  if (attempts > budget)
    throw new ApiError(429, "SLOW_DOWN", "尝试次数较多，请稍后再试。");
}
type Tx = Prisma.TransactionClient;
async function lock(tx: Tx, s: Session) {
  await tx.$queryRaw`SELECT id FROM users WHERE id=${s.userId}::uuid FOR UPDATE`;
  if (
    !(await tx.session.findFirst({
      where: {
        id: s.id,
        userId: s.userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
    }))
  )
    throw denied();
}
export async function staff(
  tx: Tx,
  s: Session,
  role: "analyst" | "editor" | "admin",
  writing = false,
) {
  if (writing) await lock(tx, s);
  const a = await tx.account.findUnique({
    where: { userId: s.userId },
    select: identity,
  });
  if (!a || (a.role !== "admin" && a.role !== role)) throw denied();
  return a;
}
export async function audit(
  tx: Tx,
  actor: string,
  action: string,
  target: string,
) {
  await tx.studioAudit.create({ data: { actor, action, target } });
}
async function issue(tx: Tx, userId: string) {
  const token = randomBytes(32).toString("hex"),
    expiresAt = new Date(Date.now() + 30 * 86400000);
  await tx.session.create({
    data: { userId, tokenHash: tokenHash(token), expiresAt },
  });
  return { token, expiresAt };
}
function sessionResponse(result?: { token: string; expiresAt: Date }) {
  const response = json({ ok: true });
  response.cookies.set(COOKIE, result?.token ?? "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: result?.expiresAt ?? new Date(0),
  });
  return response;
}
export async function accountAction(request: NextRequest, action: string) {
  const input = await body(request);
  if (action === "login" || action === "register") {
    const { username, password: value } = credentials.parse(input);
    await limit("auth", 60, 60);
    await limit("login:" + username, 10, 300);
    const current = await findSession(request);
    const existing = await db.account.findUnique({ where: { username } });
    if (action === "login") {
      await verify(value, existing?.passwordHash);
      if (!existing) throw authFail();
      return sessionResponse(
        await db.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT id FROM users WHERE id=${existing.userId}::uuid FOR UPDATE`;
          const user = await tx.account.findUnique({ where: { username } });
          if (user?.passwordHash !== existing.passwordHash) throw authFail();
          if (current)
            await tx.session.updateMany({
              where: { id: current.id },
              data: { revokedAt: new Date() },
            });
          return issue(tx, existing.userId);
        }),
      );
    }
    const hashed = await encode(value);
    const duplicate = () =>
      new ApiError(409, "UNAVAILABLE", "这个用户名不可用，请换一个。");
    if (existing) throw duplicate();
    try {
      return sessionResponse(
        await db.$transaction(async (tx) => {
          if (current) await lock(tx, current);
          const userId =
            current?.userId ?? (await tx.user.create({ data: {} })).id;
          await tx.account.create({
            data: { userId, username, passwordHash: hashed },
          });
          await tx.session.updateMany({
            where: { userId, revokedAt: null },
            data: { revokedAt: new Date() },
          });
          await tx.loginBudget.deleteMany({
            where: { until: { lt: new Date() } },
          });
          return issue(tx, userId);
        }),
      );
    } catch (e) {
      if (e instanceof Error && "code" in e && e.code === "P2002")
        throw duplicate();
      throw e;
    }
  }
  const s = await requireSession(request);
  const userId = s.userId;
  if (action === "logout") {
    const { all } = z
      .object({ all: z.boolean().optional() })
      .strict()
      .parse(input);
    await db.session.updateMany({
      where: { userId, ...(!all ? { id: s.id } : {}), revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return sessionResponse();
  }
  if (action === "password" || action === "activate") {
    const fields =
      action === "password"
        ? z.object({ password, next: password }).strict().parse(input)
        : z
            .object({ password, code: z.string().trim().length(48) })
            .strict()
            .parse(input);
    await limit("change:" + userId, 8, 300);
    const user = await db.account.findUnique({ where: { userId } });
    await verify(fields.password, user?.passwordHash);
    const replacement = "next" in fields ? await encode(fields.next) : null;
    return sessionResponse(
      await db.$transaction(async (tx) => {
        await lock(tx, s);
        const account = await tx.account.findUnique({ where: { userId } });
        if (!account || account.passwordHash !== user?.passwordHash)
          throw authFail();
        if ("code" in fields) {
          const used = await tx.studioInvite.deleteMany({
            where: {
              digest: tokenHash(fields.code),
              expiresAt: { gt: new Date() },
            },
          });
          if (!used.count)
            throw new ApiError(403, "INVALID_INVITE", "授权码无效或已过期。");
          await tx.account.update({
            where: { userId },
            data: { role: "admin" },
          });
          await audit(tx, userId, "激活管理员", userId);
        } else if (replacement)
          await tx.account.update({
            where: { userId },
            data: { passwordHash: replacement },
          });
        await tx.session.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        return issue(tx, userId);
      }),
    );
  }
  throw new ApiError(404, "NOT_FOUND", "未找到操作。");
}
