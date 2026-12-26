import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "../../src/server/db";
import {
  steps,
  type AssessmentDTO,
  type Answers,
} from "../../src/domain/assessment";
import { standard } from "../fixtures";

const base = process.env.TEST_BASE_URL ?? "http://localhost:3101";
const users: string[] = [];
type Client = {
  cookie: string;
  sessionId: string;
  userId: string;
  request: (path: string, method?: string, data?: unknown) => Promise<Response>;
};
beforeAll(() => {
  const url = new URL(process.env.DATABASE_URL!);
  if (
    url.pathname !== "/shuzhan_test" ||
    !["localhost", "127.0.0.1", "postgres"].includes(url.hostname)
  )
    throw new Error("Unsafe integration database target");
});
afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: users } } });
  await db.$disconnect();
});
async function client(): Promise<Client> {
  const response = await fetch(`${base}/api/v1/sessions`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  expect(response.status).toBe(201);
  const { sessionId } = await response.json();
  const cookie = response.headers.get("set-cookie")!.split(";")[0];
  const session = await db.session.findUniqueOrThrow({
    where: { id: sessionId },
  });
  users.push(session.userId);
  return {
    cookie,
    sessionId,
    userId: session.userId,
    request: (path, method = "GET", data) =>
      fetch(`${base}${path}`, {
        method,
        headers: {
          cookie,
          ...(data === undefined ? {} : { "content-type": "application/json" }),
        },
        body: data === undefined ? undefined : JSON.stringify(data),
      }),
  };
}
async function draft(c: Client): Promise<AssessmentDTO> {
  const response = await c.request("/api/v1/assessments", "POST", {});
  expect(response.status).toBe(201);
  return response.json();
}
async function filled(c: Client, answers: Answers = standard) {
  let a = await draft(c);
  for (const step of steps) {
    const response = await c.request(
      `/api/v1/assessments/${a.id}/steps/${step.key}`,
      "PUT",
      {
        expectedVersion: a.version,
        data: { [step.field]: answers[step.field] },
      },
    );
    expect(response.status).toBe(200);
    a = await response.json();
  }
  return a;
}
async function submitted(c: Client) {
  const a = await filled(c);
  expect(
    (
      await c.request(`/api/v1/assessments/${a.id}/submit`, "POST", {
        expectedVersion: a.version,
      })
    ).status,
  ).toBe(200);
  return a;
}
const payBody = (assessmentId: string, eventId = randomUUID()) => ({
  eventId,
  assessmentId,
  planCode: "studio_30d",
});

describe("HTTP persistence against real PostgreSQL", () => {
  it.each(["gain", "maintain"] as const)(
    "persists and submits %s with a lower target",
    async (goal) => {
      const c = await client();
      const a = await filled(c, { ...standard, goal, targetKg: 65 });
      const submit = await c.request(
        `/api/v1/assessments/${a.id}/submit`,
        "POST",
        { expectedVersion: a.version },
      );
      expect(submit.status).toBe(200);
      const stored = await db.assessmentResult.findUniqueOrThrow({
        where: { assessmentId: a.id },
      });
      expect(stored.inputSnapshot).toMatchObject({
        goal,
        weightKg: 70,
        targetKg: 65,
      });
      expect(stored.report).toMatchObject({
        suggestedKcal: 1660,
        estimatedDays: 278,
      });
    },
  );
  it("rejects a higher lose target and a lower-than-supported BMI target on the server", async () => {
    const c = await client();
    let a = await filled(c, { ...standard, targetKg: 75 });
    for (const targetKg of [75, 45]) {
      if (targetKg !== 75)
        a = await (
          await c.request(`/api/v1/assessments/${a.id}/steps/target`, "PUT", {
            expectedVersion: a.version,
            data: { targetKg },
          })
        ).json();
      expect(
        (
          await c.request(`/api/v1/assessments/${a.id}/submit`, "POST", {
            expectedVersion: a.version,
          })
        ).status,
      ).toBe(422);
      expect(
        await db.assessmentResult.count({ where: { assessmentId: a.id } }),
      ).toBe(0);
    }
  });
  it("restores out-of-order answers, preserves other fields, and treats repeats as no-ops", async () => {
    const c = await client(),
      a = await draft(c);
    const path = `/api/v1/assessments/${a.id}/steps/age`;
    const payload = { expectedVersion: 0, data: { age: 30 } };
    const first = await (await c.request(path, "PUT", payload)).json();
    const replay = await (await c.request(path, "PUT", payload)).json();
    expect(replay.version).toBe(first.version);
    expect(replay.updatedAt).toBe(first.updatedAt);
    expect(
      (
        await c.request(`/api/v1/assessments/${a.id}/steps/goal`, "PUT", {
          expectedVersion: first.version,
          data: { goal: "lose" },
        })
      ).status,
    ).toBe(200);
    const restored = await (
      await c.request(`/api/v1/assessments/${a.id}`)
    ).json();
    expect(restored.answers).toEqual({ goal: "lose", age: 30 });
    expect(restored.nextStep).toBe("sex");
    expect((await (await c.request("/api/v1/me")).json()).draft.id).toBe(a.id);
    expect((await draft(c)).id).toBe(a.id);
    expect(
      (await c.request(path, "PUT", { expectedVersion: 0, data: { age: 31 } }))
        .status,
    ).toBe(409);
  });
  it("serializes two conflicting updates; exactly one wins", async () => {
    const c = await client(),
      a = await draft(c),
      path = `/api/v1/assessments/${a.id}/steps/age`;
    const responses = await Promise.all(
      [30, 31].map((age) =>
        c.request(path, "PUT", { expectedVersion: 0, data: { age } }),
      ),
    );
    expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
    const saved = await (await c.request(`/api/v1/assessments/${a.id}`)).json();
    expect([30, 31]).toContain(saved.answers.age);
    expect(saved.version).toBe(1);
  });
  it("creates only one draft under concurrent starts", async () => {
    const c = await client();
    const drafts = await Promise.all([draft(c), draft(c), draft(c)]);
    expect(new Set(drafts.map((a) => a.id)).size).toBe(1);
    expect(
      await db.assessment.count({
        where: { userId: c.userId, status: "draft" },
      }),
    ).toBe(1);
  });
  it("rejects incomplete submit, then creates one immutable snapshot under duplicate submit", async () => {
    const c = await client(),
      a = await draft(c);
    expect(
      (
        await c.request(`/api/v1/assessments/${a.id}/submit`, "POST", {
          expectedVersion: 0,
        })
      ).status,
    ).toBe(422);
    expect(
      await db.assessmentResult.count({ where: { assessmentId: a.id } }),
    ).toBe(0);
    const complete = await filled(c);
    const responses = await Promise.all(
      [1, 2].map(() =>
        c.request(`/api/v1/assessments/${a.id}/submit`, "POST", {
          expectedVersion: complete.version,
        }),
      ),
    );
    expect(responses.map((r) => r.status)).toEqual([200, 200]);
    const r = await db.assessmentResult.findUniqueOrThrow({
      where: { assessmentId: a.id },
    });
    expect(r.inputSnapshot).toEqual(standard);
    expect(r.inputVersion).toBe(8);
    expect(
      (
        await c.request(`/api/v1/assessments/${a.id}/steps/age`, "PUT", {
          expectedVersion: 8,
          data: { age: 32 },
        })
      ).status,
    ).toBe(409);
    expect((await draft(c)).id).not.toBe(a.id);
  });
  it("a racing save and submit cannot produce a mixed result snapshot", async () => {
    const c = await client(),
      a = await filled(c);
    const [save, submit] = await Promise.all([
      c.request(`/api/v1/assessments/${a.id}/steps/age`, "PUT", {
        expectedVersion: a.version,
        data: { age: 31 },
      }),
      c.request(`/api/v1/assessments/${a.id}/submit`, "POST", {
        expectedVersion: a.version,
      }),
    ]);
    expect([save.status, submit.status].sort()).toEqual([200, 409]);
    const stored = await db.assessment.findUniqueOrThrow({
      where: { id: a.id },
    });
    const result = await db.assessmentResult.findUnique({
      where: { assessmentId: a.id },
    });
    if (result) {
      expect(stored.status).toBe("submitted");
      expect(result.inputSnapshot).toEqual(standard);
    } else {
      expect(stored.status).toBe("draft");
      expect(stored.age).toBe(31);
    }
  });
  it.each(["30", null, true, {}, [], 17, 81, 1e300])(
    "blocks invalid age %j",
    async (age) => {
      const c = await client(),
        a = await draft(c);
      const response = await c.request(
        `/api/v1/assessments/${a.id}/steps/age`,
        "PUT",
        { expectedVersion: 0, data: { age } },
      );
      expect(response.status).toBe(422);
      expect((await response.json()).error.code).toBe("VALIDATION_ERROR");
      expect(
        (await db.assessment.findUniqueOrThrow({ where: { id: a.id } }))
          .version,
      ).toBe(0);
    },
  );
  it("rejects body/field injection, non-finite raw JSON, invalid JSON and cross-origin writes", async () => {
    const c = await client(),
      a = await draft(c),
      url = `${base}/api/v1/assessments/${a.id}/steps/age`;
    expect(
      (
        await c.request(`/api/v1/assessments/${a.id}/steps/age`, "PUT", {
          expectedVersion: 0,
          data: { age: 30, subscription_status: "active" },
        })
      ).status,
    ).toBe(422);
    for (const [body, status] of [
      ["{", 400],
      ['{"expectedVersion":0,"data":{"age":1e999}}', 422],
      ['{"expectedVersion":0,"data":{"age":NaN}}', 400],
    ] as const) {
      expect(
        (
          await fetch(url, {
            method: "PUT",
            headers: { cookie: c.cookie, "content-type": "application/json" },
            body,
          })
        ).status,
      ).toBe(status);
    }
    expect(
      (
        await fetch(url, {
          method: "PUT",
          headers: {
            cookie: c.cookie,
            "content-type": "application/json",
            origin: "https://elsewhere.example",
          },
          body: "{}",
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await fetch(url, {
          method: "PUT",
          headers: { cookie: c.cookie, "content-type": "text/plain" },
          body: "{}",
        })
      ).status,
    ).toBe(415);
    expect(
      (
        await fetch(url, {
          method: "PUT",
          headers: { cookie: c.cookie, "content-type": "application/json" },
          body: JSON.stringify({ text: "x".repeat(9000) }),
        })
      ).status,
    ).toBe(413);
  });
  it("database constraints reject invalid values even outside the API", async () => {
    const c = await client(),
      a = await draft(c);
    await expect(
      db.assessment.update({ where: { id: a.id }, data: { age: 1 } }),
    ).rejects.toThrow();
    await expect(
      db.assessment.create({ data: { userId: c.userId } }),
    ).rejects.toThrow();
  });
});
describe("session, entitlement and atomic demo payment", () => {
  it("switches to a clean demo identity only after confirmation; preserves and isolates the old paid record", async () => {
    const original = await client();
    const a = await submitted(original);
    await original.request("/pay", "POST", payBody(a.id));
    for (const input of [
      {},
      { confirm: false },
      { confirm: true, userId: original.userId },
    ]) {
      const rejected = await original.request(
        "/api/v1/sessions/fresh-demo",
        "POST",
        input,
      );
      expect(rejected.status).toBe(422);
      expect(rejected.headers.get("set-cookie")).toBeNull();
    }
    const blocked = await fetch(`${base}/api/v1/sessions/fresh-demo`, {
      method: "POST",
      headers: {
        cookie: original.cookie,
        "content-type": "application/json",
        origin: "https://elsewhere.example",
      },
      body: JSON.stringify({ confirm: true }),
    });
    expect(blocked.status).toBe(403);
    const freshResponse = await original.request(
      "/api/v1/sessions/fresh-demo",
      "POST",
      { confirm: true },
    );
    expect(freshResponse.status).toBe(201);
    const fresh = await freshResponse.json();
    const cookie = freshResponse.headers.get("set-cookie")!.split(";")[0];
    const stored = await db.session.findUniqueOrThrow({
      where: { id: fresh.sessionId },
    });
    users.push(stored.userId);
    expect(stored.userId).not.toBe(original.userId);
    const freshMe = await (
      await fetch(`${base}/api/v1/me`, { headers: { cookie } })
    ).json();
    expect(freshMe).toMatchObject({
      draft: null,
      latestReportId: null,
      subscription: { active: false },
    });
    expect(
      (
        await fetch(`${base}/api/v1/assessments/${a.id}/result`, {
          headers: { cookie },
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await (
          await original.request(`/api/v1/assessments/${a.id}/result`)
        ).json()
      ).access,
    ).toBe("full");
  });
  it("returns no paid fields anywhere before payment; unlocks after payment; replay is stable", async () => {
    const c = await client(),
      a = await submitted(c);
    const endpoint = `/api/v1/assessments/${a.id}/result`;
    const before = await c.request(endpoint),
      preview = await before.json();
    expect(before.headers.get("cache-control")).toContain("no-store");
    expect(preview.access).toBe("preview");
    expect(preview).not.toHaveProperty("details");
    expect(JSON.stringify(preview)).not.toMatch(
      /suggestedKcal|curve|targetDate|bmr|advice/,
    );
    const resume = await (
      await c.request(`/api/v1/assessments/${a.id}`)
    ).json();
    expect(Object.keys(resume).sort()).toEqual(
      [
        "id",
        "status",
        "version",
        "answers",
        "completedSteps",
        "nextStep",
        "updatedAt",
      ].sort(),
    );
    expect(
      JSON.stringify(await (await c.request("/api/v1/me")).json()),
    ).not.toMatch(/suggestedKcal|curve|targetDate|inputSnapshot/);
    const html = await (await c.request(`/results/${a.id}`)).text();
    expect(html).not.toContain("suggestedKcal");
    const stored = await db.assessmentResult.findUniqueOrThrow({
      where: { assessmentId: a.id },
    });
    expect(html).not.toContain(
      (stored.report as { targetDate: string }).targetDate,
    );
    const event = payBody(a.id);
    const pay = await c.request("/pay", "POST", event),
      outcome = await pay.json();
    expect(pay.status).toBe(200);
    expect(await (await c.request("/pay", "POST", event)).json()).toEqual(
      outcome,
    );
    expect(await (await c.request(endpoint)).json()).toMatchObject({
      access: "full",
      details: { suggestedKcal: 1660 },
    });
    expect(await db.paymentEvent.count({ where: { userId: c.userId } })).toBe(
      1,
    );
    expect(
      (await (await c.request("/pay", "POST", payBody(a.id))).json())
        .subscription.expiresAt,
    ).toBe(outcome.subscription.expiresAt);
    const otherAssessment = await submitted(c);
    expect(
      (
        await (
          await c.request(`/api/v1/assessments/${otherAssessment.id}/result`)
        ).json()
      ).access,
    ).toBe("full");
    expect(
      (
        await c.request("/pay", "POST", {
          ...event,
          assessmentId: otherAssessment.id,
        })
      ).status,
    ).toBe(409);
    await db.subscription.update({
      where: { userId: c.userId },
      data: {
        currentPeriodStart: new Date(Date.now() - 100000),
        currentPeriodEnd: new Date(Date.now() - 1000),
      },
    });
    expect((await (await c.request(endpoint)).json()).access).toBe("preview");
    const stranger = await client();
    expect((await stranger.request("/pay", "POST", event)).status).toBe(409);
  });
  it("serves a stored v1 report unchanged after the model upgrade", async () => {
    const c = await client(),
      a = await submitted(c);
    const stored = await db.assessmentResult.findUniqueOrThrow({
      where: { assessmentId: a.id },
    });
    const legacy = {
      ...(stored.report as Record<string, unknown>),
      estimatedDays: 132,
      targetDate: "2027-05-02",
      curve: [
        { date: "2026-12-21", weightKg: 70 },
        { date: "2027-05-02", weightKg: 65 },
      ],
      projectionNote: "原始静态估算",
    };
    await db.assessmentResult.update({
      where: { assessmentId: a.id },
      data: { algorithmVersion: "mifflin-demo-v1", report: legacy },
    });
    await c.request("/pay", "POST", payBody(a.id));
    const report = await (
      await c.request(`/api/v1/assessments/${a.id}/result`)
    ).json();
    expect(report.details).toMatchObject({
      algorithmVersion: "mifflin-demo-v1",
      estimatedDays: 132,
      targetDate: "2027-05-02",
      curve: legacy.curve,
      projectionNote: "原始静态估算",
    });
    expect(report.details.modelNote).toContain("静态");
    expect(
      (
        await db.assessmentResult.findUniqueOrThrow({
          where: { assessmentId: a.id },
        })
      ).report,
    ).toEqual(legacy);
  });
  it("does not extend the subscription when different payment events race", async () => {
    const c = await client(),
      a = await submitted(c);
    const responses = await Promise.all(
      [1, 2, 3].map(() => c.request("/pay", "POST", payBody(a.id))),
    );
    expect(responses.map((r) => r.status)).toEqual([200, 200, 200]);
    const outcomes = await Promise.all(responses.map((r) => r.json()));
    expect(new Set(outcomes.map((o) => o.subscription.expiresAt)).size).toBe(1);
  });
  it("denies missing/expired sessions, other users, and unsubmitted payment", async () => {
    const c = await client(),
      stranger = await client(),
      a = await draft(c);
    expect((await fetch(`${base}/api/v1/me`)).status).toBe(401);
    for (const suffix of ["", "/result"])
      expect(
        (await stranger.request(`/api/v1/assessments/${a.id}${suffix}`)).status,
      ).toBe(404);
    expect(
      (
        await stranger.request(`/api/v1/assessments/${a.id}/steps/age`, "PUT", {
          expectedVersion: 0,
          data: { age: 30 },
        })
      ).status,
    ).toBe(404);
    expect((await stranger.request("/pay", "POST", payBody(a.id))).status).toBe(
      404,
    );
    expect((await c.request("/pay", "POST", payBody(a.id))).status).toBe(409);
    expect((await c.request("/api/v1/assessments/not-a-uuid")).status).toBe(
      404,
    );
    expect(await db.paymentEvent.count({ where: { userId: c.userId } })).toBe(
      0,
    );
    await db.session.update({
      where: { id: c.sessionId },
      data: { revokedAt: new Date() },
    });
    expect((await c.request("/api/v1/me")).status).toBe(401);
    await db.session.update({
      where: { id: c.sessionId },
      data: {
        revokedAt: null,
        createdAt: new Date(Date.now() - 100000),
        expiresAt: new Date(Date.now() - 1000),
      },
    });
    expect((await c.request("/api/v1/me")).status).toBe(401);
  });
  it("rolls back subscription activation when payment event persistence fails", async () => {
    const c = await client(),
      a = await submitted(c),
      event = payBody(a.id);
    // Only this random event is rejected, only in the guarded disposable test database.
    await db.$executeRawUnsafe(
      `CREATE OR REPLACE FUNCTION reject_test_payment() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW."eventId" = '${event.eventId}'::uuid THEN RAISE EXCEPTION 'test failure'; END IF; RETURN NEW; END; $$`,
    );
    await db.$executeRawUnsafe(
      "CREATE TRIGGER payment_test_failure BEFORE INSERT ON payment_events FOR EACH ROW EXECUTE FUNCTION reject_test_payment()",
    );
    try {
      expect((await c.request("/pay", "POST", event)).status).toBe(500);
      expect(
        await db.subscription.findUnique({ where: { userId: c.userId } }),
      ).toBeNull();
      expect(await db.paymentEvent.count({ where: { userId: c.userId } })).toBe(
        0,
      );
    } finally {
      await db.$executeRawUnsafe(
        "DROP TRIGGER IF EXISTS payment_test_failure ON payment_events",
      );
      await db.$executeRawUnsafe(
        "DROP FUNCTION IF EXISTS reject_test_payment()",
      );
    }
  });
});

describe("versioned first week practice", () => {
  it("saves an optional time cap, snapshots it and never counts it as a required answer", async () => {
    const c = await client(),
      a = await filled(c);
    const path = `/api/v1/assessments/${a.id}`;
    const set = (sessionMinutes: unknown, expectedVersion = a.version) =>
      c.request(path + "/steps/time", "PUT", {
        expectedVersion,
        data: { sessionMinutes },
      });
    for (const v of [0, 12, 30.5, "20", false, {}])
      expect((await set(v)).status).toBe(422);
    const pref = await (await set(10)).json();
    expect(pref).toMatchObject({
      sessionMinutes: 10,
      answers: standard,
      version: 9,
      nextStep: "review",
    });
    expect(await (await set(10)).json()).toEqual(pref);
    expect((await set(30)).status).toBe(409);
    expect((await (await c.request("/api/v1/me")).json()).draft).toEqual(pref);
    const cleared = await (await set(null, 9)).json();
    expect(cleared).not.toHaveProperty("sessionMinutes");
    expect((await set(10, 10)).status).toBe(200);
    expect(
      (await c.request(path + "/submit", "POST", { expectedVersion: 11 }))
        .status,
    ).toBe(200);
    expect((await set(30, 11)).status).toBe(409);
    const stored = await db.assessmentResult.findUniqueOrThrow({
      where: { assessmentId: a.id },
    });
    expect(stored.inputSnapshot).toEqual({ ...standard, sessionMinutes: 10 });
    const free = await (await c.request(path + "/result")).json();
    expect(free.summary.firstPractice.minutes).toBe(10);
    expect(JSON.stringify(free)).not.toMatch(
      /blocks|checkins|practice_checks|completedAt|rationale|sessions|week-v1/,
    );
    await c.request("/pay", "POST", payBody(a.id));
    const full = await (await c.request(path + "/result")).json();
    expect(full.details).toMatchObject({
      weeklyMinutes: 30,
      suggestedKcal: 1660,
      estimatedDays: 278,
      practice: { version: "week-v1", limit: 10 },
    });
    expect(full.details.checkins).toHaveLength(3);
  });
  it("enforces ownership, session validity, active subscription, day and input constraints", async () => {
    const c = await client(),
      a = await submitted(c),
      other = await client();
    const path = `/api/v1/assessments/${a.id}/practice/`,
      payload = { completed: true, expectedVersion: 0 };
    expect(
      (
        await fetch(base + path + "1", {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        })
      ).status,
    ).toBe(401);
    expect((await other.request(path + "1", "PUT", payload)).status).toBe(404);
    expect((await c.request(path + "1", "PUT", payload)).status).toBe(403);
    await c.request("/pay", "POST", payBody(a.id));
    expect((await c.request(path + "2", "PUT", payload)).status).toBe(404);
    for (const d of ["0", "8", "1.0", "foo"])
      expect((await c.request(path + d, "PUT", payload)).status).toBe(422);
    for (const data of [
      { ...payload, completed: "true" },
      { ...payload, expectedVersion: -1 },
      { ...payload, completedAt: "now" },
    ])
      expect((await c.request(path + "1", "PUT", data)).status).toBe(422);
    await db.subscription.update({
      where: { userId: c.userId },
      data: { currentPeriodStart: new Date(0), currentPeriodEnd: new Date(1) },
    });
    expect((await c.request(path + "1", "PUT", payload)).status).toBe(403);
    expect(
      await db.practiceCheck.count({
        where: { assessmentId: a.id, version: { gt: 0 } },
      }),
    ).toBe(0);
  });
  it("parallel retries complete once, undo survives reload, stale writes cannot overwrite and snapshot stays immutable", async () => {
    const c = await client(),
      a = await submitted(c);
    await c.request("/pay", "POST", payBody(a.id));
    const path = `/api/v1/assessments/${a.id}`;
    const set = (completed: boolean, expectedVersion: number) =>
      c.request(path + "/practice/1", "PUT", { completed, expectedVersion });
    const snapshot = () =>
      db.assessmentResult.findUniqueOrThrow({ where: { assessmentId: a.id } });
    const before = await snapshot();
    const [one, two] = await Promise.all([set(true, 0), set(true, 0)]);
    const mark = await one.json();
    expect(mark).toEqual({
      day: 1,
      version: 1,
      completedAt: expect.any(String),
    });
    expect(await two.json()).toEqual(mark);
    expect((await set(false, 0)).status).toBe(409);
    expect(
      (await (await c.request(path + "/result")).json()).details.checkins[0],
    ).toEqual(mark);
    expect(await (await set(false, 1)).json()).toEqual({
      day: 1,
      version: 2,
      completedAt: null,
    });
    expect((await set(true, 0)).status).toBe(409);
    expect(
      (await (await c.request(path + "/result")).json()).details.checkins[0],
    ).toEqual({ day: 1, version: 2, completedAt: null });
    expect(await snapshot()).toEqual(before);
  });
  it("reads a pre-plan snapshot without generating a new schedule", async () => {
    const c = await client(),
      a = await submitted(c);
    const where = { assessmentId: a.id };
    const stored = await db.assessmentResult.findUniqueOrThrow({ where });
    const old = { ...(stored.report as Record<string, unknown>) };
    delete old.practice;
    delete old.profile;
    delete old.comparison;
    delete old.pace;
    old.estimatedDays = 150;
    old.targetDate = "2026-05-31";
    old.curve = [
      { date: "2026-01-01", weightKg: 70 },
      { date: old.targetDate, weightKg: 65 },
    ];
    await db.practiceCheck.deleteMany({ where });
    await db.assessmentResult.update({
      where,
      data: {
        algorithmVersion: "mifflin-dynamic-demo-v2",
        report: JSON.parse(JSON.stringify(old)),
      },
    });
    await c.request("/pay", "POST", payBody(a.id));
    const dto = await (
      await c.request(`/api/v1/assessments/${a.id}/result`)
    ).json();
    expect(dto.details).toMatchObject({
      algorithmVersion: "mifflin-dynamic-demo-v2",
      estimatedDays: 150,
      targetDate: old.targetDate,
      curve: old.curve,
    });
    expect(dto.details).not.toHaveProperty("comparison");
    expect(dto.details).not.toHaveProperty("practice");
    expect(dto.summary).not.toHaveProperty("firstPractice");
    expect(dto.details.weeklyMinutes).toBe(60);
  });
});

describe("report history", () => {
  it("isolates cursors, omits drafts and handles tied timestamps and concurrent inserts", async () => {
    const c = await client(),
      other = await client();
    const list = "/api/v1/assessments";
    expect(await (await c.request(list)).json()).toEqual({
      items: [],
      next: null,
    });
    const ids: string[] = [];
    for (let i = 0; i < 6; i++) ids.push((await submitted(c)).id);
    await db.assessment.updateMany({
      where: { userId: c.userId },
      data: { submittedAt: new Date("2026-01-01T01:00:00Z") },
    });
    await draft(c);
    const page = await (await c.request(list)).json();
    const ordered = ids.sort().reverse();
    expect(page.items.map((a: AssessmentDTO) => a.id)).toEqual(
      ordered.slice(0, 5),
    );
    expect(page.next).toBe(ordered[4]);
    expect(Object.keys(page.items[0]).sort()).toEqual([
      "goal",
      "id",
      "submittedAt",
      "targetKg",
      "weightKg",
    ]);
    const next = list + "?before=" + page.next;
    expect((await other.request(next)).status).toBe(404);
    expect((await c.request(list + "?before=invalid")).status).toBe(422);
    expect((await c.request(next + "&before=" + page.next)).status).toBe(422);
    const added = await submitted(c);
    const older = await (await c.request(next)).json();
    expect(older.next).toBeNull();
    expect(older.items).toHaveLength(1);
    expect(older.items[0].id).toBe(ordered[5]);
    expect((await (await c.request(list)).json()).items[0].id).toBe(added.id);
  });
});

describe("extended questionnaire persistence", () => {
  it("restores skips and zeroes, enforces completeness at both layers and freezes computed profile", async () => {
    const c = await client();
    const root = "/api/v1/assessments";
    const start = await (
      await c.request(root, "POST", { schemaVersion: 2 })
    ).json();
    const a = await filled(c);
    expect(a.id).toBe(start.id);
    expect(a.nextStep).toBe("waist");
    const path = root + "/" + a.id;
    const submit = (expectedVersion: number) =>
      c.request(path + "/submit", "POST", { expectedVersion });
    const save = (step: string, data: object, expectedVersion: number) =>
      c.request(path + "/steps/" + step, "PUT", { expectedVersion, data });
    expect((await submit(8)).status).toBe(422);
    for (const profile of [
      { waistCm: "89" },
      { strengthDays: 9 },
      { sleepHours: 23.53 },
      { bogus: true },
    ]) {
      await expect(
        db.assessment.update({ where: { id: a.id }, data: { profile } }),
      ).rejects.toThrow();
    }
    await expect(
      db.assessment.update({
        where: { id: a.id },
        data: { status: "submitted", submittedAt: new Date() },
      }),
    ).rejects.toThrow();
    expect(
      (await save("waist", { waistCm: 84, sleepHours: 8 }, 8)).status,
    ).toBe(422);
    expect((await save("waist", { waistCm: null }, 8)).status).toBe(200);
    expect(
      (await (await save("waist", { waistCm: null }, 8)).json()).version,
    ).toBe(9);
    expect((await save("waist", { waistCm: 84 }, 8)).status).toBe(409);
    await save("moderate", { moderateMinutes: 0 }, 9);
    const restored = (await (await c.request("/api/v1/me")).json()).draft;
    expect(restored.answers).toMatchObject({
      waistCm: null,
      moderateMinutes: 0,
    });
    expect(restored.nextStep).toBe("vigorous");
    await save("vigorous", { vigorousMinutes: 75 }, 10);
    await save("strength", { strengthDays: 2 }, 11);
    await save("sitting", { sittingHours: 17 }, 12);
    await save("sleep", { sleepHours: 8 }, 13);
    expect((await submit(14)).status).toBe(422);
    expect(
      await db.assessmentResult.count({ where: { assessmentId: a.id } }),
    ).toBe(0);
    await save("sitting", { sittingHours: 9 }, 14);
    expect((await submit(15)).status).toBe(200);
    const preview = await (await c.request(path + "/result")).json();
    expect(JSON.stringify(preview)).not.toMatch(
      /habits-v1|moderateMinutes|firstKg|comparison/,
    );
    await c.request("/pay", "POST", payBody(a.id));
    const dto = await (await c.request(path + "/result")).json();
    expect(dto.details.profile.recorded).toBe(5);
    expect(dto.details.profile.items[1].value).toBe("150 分钟");
    const stored = await db.assessmentResult.findUniqueOrThrow({
      where: { assessmentId: a.id },
    });
    expect(stored.inputSnapshot).toMatchObject({
      waistCm: null,
      sittingHours: 9,
    });
    expect(stored.report).toMatchObject({ profile: dto.details.profile });
  });
  it("keeps existing eight-step drafts accessible and disallows hidden profile writes", async () => {
    const c = await client(),
      a = await draft(c);
    const resumed = await (
      await c.request("/api/v1/assessments", "POST", { schemaVersion: 2 })
    ).json();
    expect(resumed.id).toBe(a.id);
    expect(
      (
        await c.request(`/api/v1/assessments/${a.id}/steps/waist`, "PUT", {
          data: { waistCm: 84 },
          expectedVersion: 0,
        })
      ).status,
    ).toBe(409);
  });
});

describe("workday assessment", () => {
  const root = "/api/v1/assessments";
  async function create(c: Client) {
    return (await c.request(root, "POST", { schemaVersion: 3 })).json();
  }
  it("persists two draft slots, locks competing edits and rejects mixed data", async () => {
    const c = await client(),
      health = await draft(c),
      [a, b] = await Promise.all([create(c), create(c)]);
    expect(a.id).toBe(b.id);
    expect(a.id).not.toBe(health.id);
    const path = root + "/" + a.id;
    expect(
      (await c.request(path + "/submit", "POST", { expectedVersion: 0 }))
        .status,
    ).toBe(422);
    expect(
      (
        await c.request(path + "/steps/age", "PUT", {
          expectedVersion: 0,
          data: { age: 25 },
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await c.request(root + "/" + health.id + "/steps/focus", "PUT", {
          expectedVersion: 0,
          data: { focus: "legs" },
        })
      ).status,
    ).toBe(409);
    const write = (focus: string) =>
      c.request(path + "/steps/focus", "PUT", {
        expectedVersion: 0,
        data: { focus },
      });
    expect((await write("none")).status).toBe(422);
    const edits = await Promise.all([write("upper"), write("legs")]);
    expect(edits.map((r) => r.status).sort()).toEqual([200, 409]);
    const me = await (await c.request("/api/v1/me")).json();
    expect(me.draft.id).toBe(health.id);
    expect(me.deskDraft.version).toBe(1);
    expect((await write(me.deskDraft.answers.focus)).status).toBe(200);
    for (const data of [
      { desk: { cue: null } },
      { desk: { focus: "bad" } },
      { desk: { extra: "x" } },
      { age: 25 },
      { status: "submitted" as const, submittedAt: new Date() },
    ]) {
      await expect(
        db.assessment.update({ where: { id: a.id }, data }),
      ).rejects.toThrow();
    }
    expect(
      await db.assessment.count({
        where: { userId: c.userId, status: "draft" },
      }),
    ).toBe(2);
  });
  it("keeps the preview separate, persists the actual routine and supports mixed history", async () => {
    const c = await client(),
      other = await client(),
      a = await create(c);
    const path = root + "/" + a.id;
    const answers = {
      focus: "legs",
      space: "roam",
      bout: "hour",
      window: "two",
      cue: "task",
    };
    let version = 0;
    for (const [key, value] of Object.entries(answers)) {
      const r = await c.request(path + "/steps/" + key, "PUT", {
        expectedVersion: version,
        data: { [key]: value },
      });
      expect(r.status).toBe(200);
      version = (await r.json()).version;
    }
    await Promise.all(
      [1, 2].map(async () =>
        expect(
          (
            await c.request(path + "/submit", "POST", {
              expectedVersion: version,
            })
          ).status,
        ).toBe(200),
      ),
    );
    const result = async () => (await c.request(path + "/result")).json();
    const preview = await result();
    expect(preview.kind).toBe("desk");
    expect(preview.summary.first.steps[0]).toBe("march");
    expect(preview).not.toHaveProperty("details");
    expect(preview.summary).not.toHaveProperty("bmi");
    expect((await other.request(path + "/result")).status).toBe(404);
    const mark = (routine: string, expectedVersion = 0) =>
      c.request(path + "/practice/1", "PUT", {
        completed: true,
        routine,
        expectedVersion,
      });
    expect((await mark("quiet")).status).toBe(403);
    expect((await c.request("/pay", "POST", payBody(a.id))).ok).toBe(true);
    expect((await mark("bad")).status).toBe(422);
    const results = await Promise.all([mark("quiet"), mark("quiet")]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    expect((await mark("quick")).status).toBe(409);
    const full = await result();
    expect(full.details.days).toHaveLength(5);
    expect(full.details.checkins[0]).toMatchObject({
      routine: "quiet",
      version: 1,
    });
    expect(
      (
        await c.request(path + "/practice/1", "PUT", {
          completed: false,
          expectedVersion: 1,
        })
      ).ok,
    ).toBe(true);
    expect((await result()).details.checkins[0]).not.toHaveProperty("routine");
    await submitted(c);
    const history = await (await c.request(root)).json();
    expect(history.items).toHaveLength(2);
    expect(
      Object.keys(
        history.items.find((r: { id: string }) => r.id === a.id),
      ).sort(),
    ).toEqual(["id", "kind", "submittedAt"]);
    await db.subscription.update({
      where: { userId: c.userId },
      data: { status: "inactive" },
    });
    expect(await result()).not.toHaveProperty("details");
    expect((await mark("regular", 2)).status).toBe(403);
  });
});

import { sampleAnswers, questions } from "../../src/domain/course";
it("keeps course drafts independent and persists the paid feedback and its reversal", async () => {
  const c = await client(),
    root = "/api/v1/assessments";
  for (const schemaVersion of [2, 3, 4])
    expect((await c.request(root, "POST", { schemaVersion })).status).toBe(201);
  const me = await (await c.request("/api/v1/me")).json();
  expect(new Set([me.draft.id, me.deskDraft.id, me.courseDraft.id]).size).toBe(
    3,
  );
  const path = root + "/" + me.courseDraft.id;
  let expectedVersion = 0;
  const put = (k: string, v: unknown) =>
    c.request(path + "/steps/" + k, "PUT", {
      expectedVersion,
      data: { [k]: v },
    });
  expect((await put("longest", 1500)).status).toBe(422);
  for (const { field } of questions) {
    const res = await put(
      field,
      field === "longest" ? 600 : sampleAnswers[field],
    );
    expect(res.status).toBe(200);
    expectedVersion = (await res.json()).version;
  }
  const submit = () => c.request(path + "/submit", "POST", { expectedVersion });
  expect((await submit()).status).toBe(422);
  expectedVersion = (await (await put("longest", 185)).json()).version;
  expect((await submit()).status).toBe(200);
  const get = async () => (await c.request(path + "/result")).json();
  const preview = await get();
  expect(preview.kind).toBe("course");
  expect(preview.summary.longest).toBe("3 小时 5 分钟");
  expect(preview.summary.first).not.toHaveProperty("quick");
  expect(preview).not.toHaveProperty("details");
  const feedback = {
    completed: true,
    expectedVersion: 0,
    routine: "quiet",
    effort: "hard",
  };
  const mark = (data: unknown) => c.request(path + "/practice/1", "PUT", data);
  expect((await mark(feedback)).ok).toBe(false);
  expect((await c.request("/pay", "POST", payBody(me.courseDraft.id))).ok).toBe(
    true,
  );
  expect((await mark(feedback)).ok).toBe(true);
  expect((await mark(feedback)).ok).toBe(true);
  expect((await mark({ ...feedback, effort: "right" })).status).toBe(409);
  const full = await get();
  expect(full.details.days).toHaveLength(5);
  expect(full.details.checkins[0]).toMatchObject({
    effort: "hard",
    routine: "quiet",
    version: 1,
  });
  expect((await mark({ completed: false, expectedVersion: 1 })).ok).toBe(true);
  expect((await get()).details.checkins[0]).toEqual({
    completedAt: null,
    day: 1,
    version: 2,
  });
});

import { createHash, randomBytes } from "node:crypto";
import { initialCatalog } from "../../src/domain/studio";
function browserSession(initialCookie = "") {
  let cookie = initialCookie;
  return async (path: string, data?: unknown, status = 200) => {
    const res = await fetch(base + "/api/v1/" + path, {
      method: data === undefined ? "GET" : "POST",
      headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    expect(res.status, path).toBe(status);
    const next = res.headers.get("set-cookie");
    if (next) cookie = next.split(";")[0];
    return res.json();
  };
}
it("upgrades a guest in place, rotates sessions and signs out other devices on password changes", async () => {
  const guest = await client(),
    draftBefore = await draft(guest);
  const first = browserSession(guest.cookie),
    second = browserSession();
  const auth = {
    username: "u" + randomBytes(6).toString("hex"),
    password: randomUUID(),
  };
  await first("account/register", { ...auth, role: "admin" }, 422);
  await first("account/register", auth);
  expect((await guest.request("/api/v1/me")).status).toBe(401);
  const me = await first("me");
  expect(me.draft.id).toBe(draftBefore.id);
  expect(me.account.role).toBe("member");
  expect(JSON.stringify(me)).not.toContain("passwordHash");
  await first("admin/overview", undefined, 403);
  await second("account/login", auth);
  expect((await second("me")).draft.id).toBe(draftBefore.id);
  const next = randomUUID();
  await first("account/password", { password: auth.password, next });
  await second("me", undefined, 401);
  await second("account/login", { ...auth, password: next });
  await second("account/logout", { all: true });
  await first("me", undefined, 401);
  await second("me", undefined, 401);
}, 20000);
it("publishes a version without changing drafts, measures a course and refunds only the current grant", async () => {
  const owner = await client(),
    editor = await client();
  const a = browserSession(owner.cookie),
    b = browserSession(editor.cookie);
  const auth = {
    username: "u" + randomBytes(6).toString("hex"),
    password: randomUUID(),
  };
  const user = {
    username: "u" + randomBytes(6).toString("hex"),
    password: randomUUID(),
  };
  await a("account/register", auth);
  await b("account/register", user);
  const code = randomBytes(24).toString("hex");
  await db.studioInvite.create({
    data: {
      digest: createHash("sha256").update(code).digest("hex"),
      expiresAt: new Date(Date.now() + 60000),
    },
  });
  await a("account/activate", { password: auth.password, code });
  await b("account/activate", { password: user.password, code }, 403);
  const old = await b("assessments", { schemaVersion: 4 }, 201);
  const content = await a("admin/content");
  const data = structuredClone(initialCatalog);
  data.prompts[0].title = "专用测试问题";
  const published = await a("admin/content", {
    version: content.version,
    data,
  });
  try {
    await a("admin/content", { version: content.version, data }, 409);
    const fresh = await a("assessments", { schemaVersion: 4 }, 201);
    expect(fresh.edition.prompts[0].title).toBe("专用测试问题");
    expect((await b("assessments/" + old.id)).edition).toEqual(old.edition);
    await a("admin/role", {
      id: editor.userId,
      role: "editor",
      previous: "member",
    });
    await b("me", undefined, 401);
    await b("account/login", user);
    await b("admin/content");
    await b("admin/users", undefined, 403);
    await b("admin/overview", undefined, 403);
    await a("admin/role", {
      id: editor.userId,
      role: "analyst",
      previous: "editor",
    });
    await b("account/login", user);
    await b("admin/overview");
    await b("admin/content", undefined, 403);

    const c = await client(),
      course = await (
        await c.request("/api/v1/assessments", "POST", { schemaVersion: 4 })
      ).json();

    const path = "/api/v1/assessments/" + course.id;
    let version = course.version;
    for (const { field } of questions) {
      const saved = await c.request(path + "/steps/" + field, "PUT", {
        expectedVersion: version,
        data: { [field]: sampleAnswers[field] },
      });
      version = (await saved.json()).version;
    }
    expect(
      (await c.request(path + "/submit", "POST", { expectedVersion: version }))
        .ok,
    ).toBe(true);
    const event = { kind: "view", assessmentId: course.id };
    await b("signals", event, 404);
    for (let i = 0; i < 2; i++)
      expect((await c.request("/api/v1/signals", "POST", event)).ok).toBe(true);
    expect(await db.signal.count({ where: { assessmentId: course.id } })).toBe(
      1,
    );
    const payment = payBody(course.id),
      duplicate = payBody(course.id);
    for (const p of [payment, duplicate])
      expect((await c.request("/pay", "POST", p)).ok).toBe(true);
    const overview = await a("admin/overview?range=7");
    expect(overview.totals.views).toBeGreaterThan(0);
    const orders = await a("admin/orders");
    expect(
      orders.items.find((r: { id: string }) => r.id === payment.eventId)
        .canRefund,
    ).toBe(true);
    await a("admin/refund", { id: duplicate.eventId }, 409);
    await b("admin/refund", { id: payment.eventId }, 403);
    await a("admin/refund", { id: payment.eventId });
    await a("admin/refund", { id: payment.eventId });
    expect((await c.request("/pay", "POST", payment)).status).toBe(409);
    expect((await (await c.request(path + "/result")).json()).access).toBe(
      "preview",
    );
    expect(
      (await a("admin/audit")).items.filter(
        (r: { target: string }) => r.target === payment.eventId.slice(0, 8),
      ),
    ).toHaveLength(1);
    const usersList = JSON.stringify(await a("admin/users"));
    expect(usersList).not.toContain("passwordHash");
    expect(usersList).not.toContain("weightKg");
    expect((await a("admin/health")).total).toBeGreaterThan(0);
  } finally {
    await db.studioEdition.deleteMany({
      where: { version: published.version },
    });
    await db.studioAudit.deleteMany({ where: { actor: owner.userId } });
  }
}, 30000);

import { demoPortrait, integratedQuestions } from "../../src/domain/integrated";
it("persists an integrated snapshot, gates history and keeps prior reports as of submission", async () => {
  const c = await client(),
    other = await client(),
    root = "/api/v1/assessments";
  const start = async () =>
    (await c.request(root, "POST", { schemaVersion: 5 })).json();
  const first = await start();
  expect((await start()).id).toBe(first.id);
  expect(
    (await (await c.request("/api/v1/me")).json()).integratedDraft.id,
  ).toBe(first.id);
  async function submit(id: string, second = false) {
    const path = root + "/" + id;
    let expectedVersion = 0;
    const put = (data: unknown) =>
      c.request(path + "/steps/integrated", "PUT", { expectedVersion, data });
    expect((await put({ length: "12" })).status).toBe(422);
    expect((await put({ ready: "stop" })).status).toBe(422);
    expect((await put({ length: "5", daily: 123 })).status).toBe(422);
    const answers = {
      ...demoPortrait,
      ...(second
        ? { area: "lower", length: "5", tension: [null, 0, 2, 1] }
        : {}),
    };
    for (const { field } of integratedQuestions) {
      const data = { [field]: answers[field] };
      const response = await put(data);
      expect(response.status, field).toBe(200);
      if (!expectedVersion) {
        expect((await put(data)).status).toBe(200);
        expect((await put({ length: "10" })).status).toBe(409);
      }
      expectedVersion = (await response.json()).version;
    }
    if (second) {
      const changed = await (await put({ area: "hands" })).json();
      expect(changed.answers).not.toHaveProperty("tension");
      expect(changed.answers).not.toHaveProperty("impact");
      expectedVersion = changed.version;
      expect(
        (await c.request(path + "/submit", "POST", { expectedVersion })).status,
      ).toBe(422);
      for (const key of ["tension", "impact"] as const)
        expectedVersion = (await (await put({ [key]: answers[key] })).json())
          .version;
    }
    expect(
      (await c.request(path + "/submit", "POST", { expectedVersion })).ok,
    ).toBe(true);
    return path;
  }
  const one = await submit(first.id);
  const result = async (path: string) =>
    (await c.request(path + "/result")).json();
  const preview = await result(one);
  expect(preview).not.toHaveProperty("details");
  expect(preview.summary.insights.aerobic).toBe(100);
  expect((await other.request(one + "/result")).status).toBe(404);
  expect(
    (await (await other.request("/api/v1/measurements")).json()).body,
  ).toBeNull();
  expect((await (await c.request("/api/v1/measurements")).json()).body).toEqual(
    demoPortrait.body,
  );
  expect((await c.request("/pay", "POST", payBody(first.id))).ok).toBe(true);
  const two = await submit((await start()).id, true);
  const full = await result(two);
  expect(
    full.details.history.map((x: { tension: number }) => x.tension),
  ).toEqual([null, 2]);
  expect((await result(one)).details.history).toHaveLength(1);
  expect(
    (
      await c.request(two + "/practice/1", "PUT", {
        completed: true,
        expectedVersion: 0,
        routine: "quick",
      })
    ).status,
  ).toBe(422);
  expect(
    (
      await c.request(one + "/practice/1", "PUT", {
        completed: true,
        expectedVersion: 0,
        routine: "quick",
      })
    ).ok,
  ).toBe(true);
});
