import { z } from "zod";
import type { NextRequest } from "next/server";
import { db } from "./db";
import { ApiError, body, json } from "./http";
import { requireSession } from "./session";
import { integratedQuestions as questions } from "@/domain/integrated";
const dayMs = 86400000;
const utcDay = () => new Date(Math.floor(Date.now() / dayMs) * dayMs);
export async function signal(req: NextRequest) {
  const data = z
    .union([
      z.object({ kind: z.enum(["home", "trial", "trialFinish"]) }).strict(),
      z
        .object({
          kind: z.enum(["view", "start", "finish", "checkout"]),
          assessmentId: z.uuid(),
        })
        .strict(),
    ])
    .parse(await body(req));
  if (req.headers.get("DNT") === "1" || req.headers.get("Sec-GPC") === "1")
    return json({ ok: true });
  const day = utcDay(),
    kind = data.kind;
  if ("assessmentId" in data) {
    const { assessmentId } = data,
      { userId } = await requireSession(req);
    const found = await db.assessment.findFirst({
      where: {
        id: assessmentId,
        userId,
        status: "submitted",
        schemaVersion: { in: [4, 5] },
      },
      select: { id: true },
    });
    if (!found) throw new ApiError(404, "NOT_FOUND", "未找到课表。");
    await db.signal.createMany({
      data: [{ assessmentId, day, kind }],
      skipDuplicates: true,
    });
  } else {
    await db.dailyCount.upsert({
      where: { day_kind: { day, kind } },
      create: { day, kind, count: 1 },
      update: { count: { increment: 1 } },
    });
  }
  return json({ ok: true });
}
type Counts = {
  day: string;
  started: number;
  submitted: number;
  views: number;
  played: number;
  finished: number;
  checkout: number;
  paid: number;
  d1: number;
  eligible: number;
  checks: number;
  hard: number;
  light: number;
  right: number;
  five: number;
  ten: number;
  twelve: number;
  fifteen: number;
  refunded: number;
};
export async function analytics(range: number) {
  const today = utcDay(),
    from = new Date(today.getTime() - (range - 1) * dayMs);
  const [series, progress, counters, registered, active] = await Promise.all([
    db.$queryRaw<Counts[]>`
 WITH cohort AS (
 SELECT id, ("createdAt" AT TIME ZONE 'UTC')::date AS day, status, coalesce(integrated->>'length',course->>'length') AS length,
 ("submittedAt" AT TIME ZONE 'UTC')::date AS completed FROM assessments WHERE "schemaVersion" IN (4,5) AND "createdAt">=${from}
 ), per_course AS (
 SELECT c.id,bool_or(s.kind='view') viewed,bool_or(s.kind='start') played,bool_or(s.kind='finish') finished,bool_or(s.kind='checkout') checkout,
 bool_or(s.kind='view' AND s.day=c.completed+1) d1
 FROM cohort c JOIN signals s ON s."assessmentId"=c.id GROUP BY c.id
 ), orders AS (
 SELECT p."assessmentId" id, bool_or(p."refundedAt" IS NULL) paid,bool_or(p."refundedAt" IS NOT NULL) refunded FROM payment_events p JOIN cohort c ON p."assessmentId"=c.id WHERE granted GROUP BY 1
 ), practice AS (
 SELECT c.id,count(*) checks, count(*) FILTER(WHERE effort='hard') hard,count(*) FILTER(WHERE effort='light') light,count(*) FILTER(WHERE effort='right') "right"
 FROM practice_checks k JOIN cohort c ON k."assessmentId"=c.id WHERE k."completedAt" IS NOT NULL GROUP BY c.id
 )
 SELECT to_char(day,'YYYY-MM-DD') AS day, count(*)::int started,
 count(completed)::int submitted, count(*) FILTER(WHERE viewed)::int views,
 count(*) FILTER(WHERE played)::int played,count(*) FILTER(WHERE finished)::int finished,
 count(*) FILTER(WHERE checkout)::int checkout,count(*) FILTER(WHERE paid)::int paid,
 count(*) FILTER(WHERE refunded)::int refunded,
 count(*) FILTER(WHERE d1 AND completed<${today}::date-1)::int d1,count(*) FILTER(WHERE completed<${today}::date-1)::int eligible,
 coalesce(sum(checks),0)::int checks,coalesce(sum(hard),0)::int hard,coalesce(sum(light),0)::int light,coalesce(sum("right"),0)::int "right",
 count(*) FILTER(WHERE length='5' AND completed IS NOT NULL)::int five,
 count(*) FILTER(WHERE length='10' AND completed IS NOT NULL)::int ten,
 count(*) FILTER(WHERE length='12' AND completed IS NOT NULL)::int twelve,
 count(*) FILTER(WHERE length='15' AND completed IS NOT NULL)::int fifteen
 FROM cohort LEFT JOIN per_course USING(id) LEFT JOIN orders USING(id) LEFT JOIN practice USING(id)
 GROUP BY day ORDER BY day`,
    db.$queryRaw<
      { field: string; n: number }[]
    >`SELECT q.field,count(*)::int n FROM assessments a CROSS JOIN LATERAL jsonb_object_keys(a.integrated) q(field)
 WHERE "schemaVersion"=5 AND "createdAt">=${from} GROUP BY q.field`,
    db.dailyCount.groupBy({
      by: ["kind"],
      where: { day: { gte: from } },
      _sum: { count: true },
    }),
    db.account.count({ where: { createdAt: { gte: from } } }),
    db.subscription.count({
      where: { status: "active", currentPeriodEnd: { gt: new Date() } },
    }),
  ]);
  const total = (key: Exclude<keyof Counts, "day">) =>
    series.reduce((s, r) => s + r[key], 0);
  const totals = {
    started: total("started"),
    submitted: total("submitted"),
    views: total("views"),
    played: total("played"),
    finished: total("finished"),
    checkout: total("checkout"),
    paid: total("paid"),
    refunded: total("refunded"),
    d1: total("d1"),
    eligible: total("eligible"),
    checks: total("checks"),
    hard: total("hard"),
    light: total("light"),
    right: total("right"),
    five: total("five"),
    ten: total("ten"),
    twelve: total("twelve"),
    fifteen: total("fifteen"),
  };
  const counter = (kind: string) =>
    counters.find((c) => c.kind === kind)?._sum.count ?? 0;
  return {
    totals,
    registered,
    active,
    home: counter("home"),
    trial: counter("trial"),
    trialFinish: counter("trialFinish"),
    trend: Array.from({ length: range }, (_, i) => {
      const day = new Date(from.getTime() + i * dayMs)
          .toISOString()
          .slice(0, 10),
        r = series.find((x) => x.day === day);
      return {
        day,
        started: r?.started ?? 0,
        submitted: r?.submitted ?? 0,
        paid: r?.paid ?? 0,
      };
    }),
    progress: questions.map((q) => ({
      label: q.name,
      n: progress.find((item) => item.field === q.field)?.n ?? 0,
    })),
  };
}
