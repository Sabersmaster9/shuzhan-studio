import { createHash, randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";
import { db } from "./db";
import { ApiError } from "./http";

export const COOKIE = "shuzhan_session";
export const tokenHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export async function findSession(request: NextRequest) {
  const token = request.cookies.get(COOKIE)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: tokenHash(token) },
  });
  return session && !session.revokedAt && session.expiresAt > new Date()
    ? session
    : null;
}
export async function requireSession(request: NextRequest) {
  const session = await findSession(request);
  if (!session)
    throw new ApiError(
      401,
      "SESSION_REQUIRED",
      "会话已过期或尚未开始，请回到首页重新开始。",
    );
  return session;
}
export async function createSession() {
  const token = randomBytes(32).toString("hex");
  const session = await db.session.create({
    data: {
      tokenHash: tokenHash(token),
      expiresAt: new Date(Date.now() + 30 * 86_400_000),
      user: { create: {} },
    },
  });
  return { session, token };
}
