import { accountAction } from "@/server/account";
import { operations } from "@/server/operations";
import { signal } from "@/server/analytics";
import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  assessmentDTO,
  getResult,
  reportHistory,
  me,
  recentBody,
  ownedAssessment,
  saveStep,
  setPracticeCheck,
  startAssessment,
  submitAssessment,
} from "@/server/assessment-service";
import { ApiError, body, endpoint, json } from "@/server/http";
import {
  COOKIE,
  createSession,
  findSession,
  requireSession,
} from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ path: string[] }> };
async function route(request: NextRequest, context: Context) {
  return endpoint(request, async () => {
    const { path } = await context.params;
    const [resource, id, action, step] = path;
    const method = request.method;
    if (resource === "account" && method === "POST" && path.length === 2)
      return accountAction(request, id);
    if (resource === "signals" && method === "POST" && path.length === 1)
      return signal(request);
    const freshDemo =
      resource === "sessions" && id === "fresh-demo" && path.length === 2;
    if (
      resource === "sessions" &&
      (path.length === 1 || freshDemo) &&
      method === "POST"
    ) {
      if (freshDemo) {
        if (process.env.DEMO_PAYMENTS_ENABLED !== "true")
          throw new ApiError(
            403,
            "DEMO_DISABLED",
            "当前环境未开放演示身份切换。",
          );
        z.object({ confirm: z.literal(true) })
          .strict()
          .parse(await body(request));
      } else {
        z.object({})
          .strict()
          .parse(await body(request));
        const current = await findSession(request);
        if (current) return json({ sessionId: current.id });
      }
      const { session, token } = await createSession();
      const response = json({ sessionId: session.id }, 201);
      response.cookies.set(COOKIE, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        expires: session.expiresAt,
      });
      return response;
    }
    const session = await requireSession(request);
    if (resource === "admin" && path.length === 2)
      return operations(request, session, id);
    if (resource === "measurements" && path.length === 1 && method === "GET")
      return json(await recentBody(session.userId));
    if (resource === "me" && path.length === 1 && method === "GET")
      return json(await me(session.userId, session.id));
    if (resource === "assessments") {
      if (path.length === 1 && method === "GET") {
        const before = request.nextUrl.searchParams.getAll("before");
        z.array(z.uuid()).max(1).parse(before);
        return json(await reportHistory(session.userId, before[0]));
      }
      if (path.length === 1 && method === "POST") {
        const { schemaVersion } = z
          .object({
            schemaVersion: z
              .union([
                z.literal(1),
                z.literal(2),
                z.literal(3),
                z.literal(4),
                z.literal(5),
              ])
              .optional(),
          })
          .strict()
          .parse(await body(request));
        return json(await startAssessment(session.userId, schemaVersion), 201);
      }
      if (id && path.length === 2 && method === "GET")
        return json(assessmentDTO(await ownedAssessment(session.userId, id)));
      if (
        id &&
        action === "steps" &&
        step &&
        path.length === 4 &&
        method === "PUT"
      )
        return json(
          await saveStep(session.userId, id, step, await body(request)),
        );
      if (
        id &&
        action === "practice" &&
        step &&
        path.length === 4 &&
        method === "PUT"
      )
        return json(
          await setPracticeCheck(session.userId, id, step, await body(request)),
        );
      if (id && action === "submit" && path.length === 3 && method === "POST")
        return json(
          await submitAssessment(session.userId, id, await body(request)),
        );
      if (id && action === "result" && path.length === 3 && method === "GET")
        return json(await getResult(session.userId, id));
    }
    throw new ApiError(404, "NOT_FOUND", "未找到这个接口。");
  });
}
export { route as GET, route as POST, route as PUT };
