import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve, relative, isAbsolute } from "node:path";
import { parseArgs } from "node:util";
import { setTimeout as delay } from "node:timers/promises";

const { values } = parseArgs({
  options: {
    "base-url": { type: "string" },
    "create-demo-records": { type: "boolean", default: false },
    out: { type: "string", default: ".local/live-check" },
  },
});
if (!values["base-url"] || !values["create-demo-records"]) {
  console.error(
    "Usage: node scripts/verify-live.mjs --base-url https://your-deployment --create-demo-records [--out .local/live-check]\nCreates three synthetic identities, seven completed assessments and three demo payment events. Requires demo payments; never resets or deletes a database.",
  );
  process.exit(2);
}
const target = new URL(values["base-url"]);
assert.ok(
  !target.username &&
    !target.password &&
    target.pathname === "/" &&
    !target.search &&
    !target.hash,
  "Use a plain origin without credentials or a path",
);
assert.ok(
  target.protocol === "https:" ||
    (target.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(target.hostname)),
  "HTTPS required outside localhost",
);
const base = target.origin;
const privateRoot = resolve(".local");
const out = resolve(values.out);
const child = relative(privateRoot, out);
assert.ok(
  child && !child.startsWith("..") && !isAbsolute(child),
  "Output must be a subdirectory of ignored .local/ (contains a synthetic session credential)",
);
await mkdir(out, { recursive: true });
const evidence = { base, verifiedAt: new Date().toISOString(), checks: [] };
function passed(name) {
  evidence.checks.push(name);
  console.log(`PASS ${name}`);
}
async function raw(path, { method = "GET", cookie, body, origin = base } = {}) {
  return fetch(`${base}${path}`, {
    method,
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(body === undefined
        ? {}
        : { "content-type": "application/json", origin }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
}
async function request(owner, path, method = "GET", body, status = 200) {
  const response = await raw(path, { method, cookie: owner?.cookie, body });
  assert.equal(
    response.status,
    status,
    `${method} ${path} returned ${response.status}, expected ${status}`,
  );
  return { response, data: await response.json() };
}
async function identity() {
  const { response, data } = await request(
    null,
    "/api/v1/sessions",
    "POST",
    {},
    201,
  );
  const header = response.headers.get("set-cookie");
  assert.match(header, /HttpOnly/i);
  assert.match(header, /Secure/i);
  assert.match(header, /SameSite=Lax/i);
  return { sessionId: data.sessionId, cookie: header.split(";")[0] };
}
try {
  // Only the read-only readiness probe retries cold-start 502/503/504 responses.
  let available = false;
  const started = Date.now();
  while (Date.now() - started < 90000) {
    try {
      const response = await raw("/api/health");
      if (response.ok) {
        available = true;
        break;
      }
      assert.ok(
        [502, 503, 504].includes(response.status),
        `Readiness returned ${response.status}`,
      );
      await response.body?.cancel();
    } catch (error) {
      if (error instanceof assert.AssertionError) throw error;
    }
    await delay(2000);
  }
  assert.ok(available, "Deployment did not become ready within 90 seconds");
  passed("public health endpoint");
  const root = await raw("/");
  assert.equal(root.status, 200);
  await root.body?.cancel();
  passed("public root page");
  const owner = await identity();
  passed("Secure / HttpOnly / SameSite session cookie");
  let { data: draft } = await request(
    owner,
    "/api/v1/assessments",
    "POST",
    { schemaVersion: 2 },
    201,
  );
  const answers = [
    ["goal", "goal", "lose"],
    ["sex", "sex", "female"],
    ["age", "age", 30],
    ["height", "heightCm", 165],
    ["weight", "weightKg", 70],
    ["target", "targetKg", 65],
    ["exercise", "exercise", "sometimes"],
    ["activity", "activity", "light"],
  ];
  const expanded = [
    ...answers,
    ["waist", "waistCm", 84],
    ["moderate", "moderateMinutes", 90],
    ["vigorous", "vigorousMinutes", 15],
    ["strength", "strengthDays", 1],
    ["sitting", "sittingHours", 8.5],
    ["sleep", "sleepHours", 6.5],
  ];
  for (let i = 0; i < expanded.length; i++) {
    const [step, field, value] = expanded[i];
    ({ data: draft } = await request(
      owner,
      `/api/v1/assessments/${draft.id}/steps/${step}`,
      "PUT",
      { expectedVersion: draft.version, data: { [field]: value } },
    ));
    if (i === 2) {
      const { data: restored } = await request(owner, "/api/v1/me");
      assert.equal(restored.draft.id, draft.id);
      assert.equal(restored.draft.answers.age, 30);
      assert.equal(restored.draft.nextStep, "height");
      passed("saved answers and next step restored through a fresh request");
    }
  }
  await request(owner, `/api/v1/assessments/${draft.id}/submit`, "POST", {
    expectedVersion: draft.version,
  });
  passed("14-step submission");
  const resultPath = `/api/v1/assessments/${draft.id}/result`;
  const { response, data: preview } = await request(owner, resultPath);
  assert.equal(preview.access, "preview");
  assert.deepEqual(
    Object.keys(preview).sort(),
    [
      "assessmentId",
      "computedAt",
      "summary",
      "subscription",
      "benefits",
      "access",
      "locked",
    ].sort(),
  );
  assert.doesNotMatch(
    JSON.stringify(preview),
    /suggestedKcal|targetDate|curve|bmr|advice|details/,
  );
  assert.match(response.headers.get("cache-control"), /private.*no-store/);
  await writeFile(
    resolve(out, "preview.json"),
    JSON.stringify(preview, null, 2),
  );
  passed("preview field allowlist and no-store cache policy");
  const checkPath = `/api/v1/assessments/${draft.id}/practice/1`;
  const checkPayload = { completed: true, expectedVersion: 0 };
  assert.equal(preview.summary.firstPractice.minutes, 20);
  assert.doesNotMatch(
    JSON.stringify(preview),
    /checkins|blocks|completedAt|rationale|sessions/,
  );
  await request(owner, checkPath, "PUT", checkPayload, 403);
  passed(
    "one public exercise, no full schedule, unpaid practice write blocked",
  );
  const stranger = await identity();
  await request(
    stranger,
    `/api/v1/assessments/${draft.id}`,
    "GET",
    undefined,
    404,
  );
  await request(stranger, resultPath, "GET", undefined, 404);
  passed("independent identity cannot read another assessment or report");
  const event = {
    eventId: randomUUID(),
    assessmentId: draft.id,
    planCode: "studio_30d",
  };
  const { data: payment } = await request(owner, "/pay", "POST", event);
  assert.equal(payment.subscription.active, true);
  const { data: replay } = await request(owner, "/pay", "POST", event);
  assert.deepEqual(replay, payment);
  const { data: second } = await request(owner, "/pay", "POST", {
    ...event,
    eventId: randomUUID(),
  });
  assert.equal(second.subscription.expiresAt, payment.subscription.expiresAt);
  passed("payment replay and distinct events do not extend active access");
  const { data: full } = await request(owner, resultPath);
  assert.equal(full.access, "full");
  assert.equal(full.details.algorithmVersion, "hall-response-demo-v3");
  assert.equal(full.details.bmr, 1420);
  assert.equal(full.details.suggestedKcal, 1660);
  assert.equal(full.details.estimatedDays, 278);
  assert.equal(full.details.curve.length, 27);
  assert.equal(full.details.curve[0].weightKg, 70);
  assert.equal(full.details.curve.at(-1).weightKg, 65);
  assert.ok(full.details.curve[13].weightKg < 67.5);
  assert.equal(full.details.targetDate, full.details.curve.at(-1).date);
  const { data: fresh } = await request(owner, resultPath);
  assert.deepEqual(fresh, full);
  await writeFile(resolve(out, "full.json"), JSON.stringify(full, null, 2));
  assert.equal(full.details.profile.recorded, 6);
  assert.equal(full.details.profile.items[1].value, "120 分钟");
  assert.equal(full.details.comparison.targetDate, null);
  assert.ok(full.details.pace.firstKg > full.details.pace.lastKg);
  passed(
    "persisted v3 model: 278 days, 27 samples, 6 wellness inputs, slower final month and alternative scenario",
  );
  assert.equal(full.details.practice.version, "week-v1");
  assert.equal(full.details.weeklyMinutes, 60);
  const [a, b] = await Promise.all(
    [1, 2].map(() => request(owner, checkPath, "PUT", checkPayload)),
  );
  assert.deepEqual(a.data, b.data);
  assert.equal(a.data.version, 1);
  await request(
    owner,
    checkPath,
    "PUT",
    { completed: false, expectedVersion: 0 },
    409,
  );
  const restored = (await request(owner, resultPath)).data;
  assert.deepEqual(restored.details.checkins[0], a.data);
  assert.deepEqual(restored.details.practice, full.details.practice);
  const undone = await request(owner, checkPath, "PUT", {
    completed: false,
    expectedVersion: 1,
  });
  assert.equal(undone.data.completedAt, null);
  assert.equal(undone.data.version, 2);
  passed(
    "concurrent completion -> version 1, stale undo -> 409, confirmed undo -> version 2",
  );
  async function scenario(client, goal, targetKg) {
    let { data: a } = await request(
      client,
      "/api/v1/assessments",
      "POST",
      {},
      201,
    );
    for (const [step, field, originalValue] of answers) {
      const value =
        field === "goal"
          ? goal
          : field === "targetKg"
            ? targetKg
            : originalValue;
      ({ data: a } = await request(
        client,
        `/api/v1/assessments/${a.id}/steps/${step}`,
        "PUT",
        { expectedVersion: a.version, data: { [field]: value } },
      ));
    }
    return a;
  }
  const stronger = await scenario(owner, "gain", 65);
  await request(owner, `/api/v1/assessments/${stronger.id}/submit`, "POST", {
    expectedVersion: stronger.version,
  });
  const { data: strongerReport } = await request(
    owner,
    `/api/v1/assessments/${stronger.id}/result`,
  );
  assert.equal(strongerReport.access, "full");
  assert.equal(strongerReport.details.suggestedKcal, 1660);
  assert.equal(strongerReport.summary.goal, "gain");
  passed(
    "strength goal accepts lower weight; an active subscription covers a new report",
  );
  const history = (await request(owner, "/api/v1/assessments")).data;
  assert.deepEqual(
    history.items.map((item) => item.id),
    [stronger.id, draft.id],
  );
  assert.doesNotMatch(
    JSON.stringify(history),
    /details|checkins|practice|inputSnapshot|curve/,
  );
  passed("two reports in newest-first history, no plan or paid fields");
  let adjusted = await scenario(stranger, "lose", 75);
  await request(
    stranger,
    `/api/v1/assessments/${adjusted.id}/submit`,
    "POST",
    { expectedVersion: adjusted.version },
    422,
  );
  ({ data: adjusted } = await request(
    stranger,
    `/api/v1/assessments/${adjusted.id}/steps/goal`,
    "PUT",
    { expectedVersion: adjusted.version, data: { goal: "maintain" } },
  ));
  ({ data: adjusted } = await request(
    stranger,
    `/api/v1/assessments/${adjusted.id}/steps/target`,
    "PUT",
    { expectedVersion: adjusted.version, data: { targetKg: 65 } },
  ));
  await request(stranger, `/api/v1/assessments/${adjusted.id}/submit`, "POST", {
    expectedVersion: adjusted.version,
  });
  const { data: adjustedReport } = await request(
    stranger,
    `/api/v1/assessments/${adjusted.id}/result`,
  );
  assert.equal(adjustedReport.access, "preview");
  assert.equal(adjustedReport.summary.goal, "maintain");
  assert.equal(adjustedReport.summary.targetKg, 65);
  passed(
    "lose rejects higher weight; maintain accepts lower weight without granting paid fields",
  );
  await request(owner, "/api/v1/sessions/fresh-demo", "POST", {}, 422);
  const { response: resetResponse, data: reset } = await request(
    owner,
    "/api/v1/sessions/fresh-demo",
    "POST",
    { confirm: true },
    201,
  );
  const resetOwner = {
    sessionId: reset.sessionId,
    cookie: resetResponse.headers.get("set-cookie").split(";")[0],
  };
  const { data: resetMe } = await request(resetOwner, "/api/v1/me");
  assert.equal(resetMe.subscription.active, false);
  assert.equal(resetMe.draft, null);
  assert.equal(resetMe.latestReportId, null);
  await request(resetOwner, resultPath, "GET", undefined, 404);
  assert.equal((await request(owner, resultPath)).data.access, "full");
  passed(
    "confirmed fresh identity is unpaid and isolated; original paid record stays intact",
  );
  const deskRoot = "/api/v1/assessments";
  let { data: desk } = await request(
    resetOwner,
    deskRoot,
    "POST",
    { schemaVersion: 3 },
    201,
  );
  const deskPath = deskRoot + "/" + desk.id;
  for (const [field, value] of Object.entries({
    focus: "upper",
    bout: "long",
    space: "roam",
    window: "two",
    cue: "meeting",
  })) {
    ({ data: desk } = await request(
      resetOwner,
      deskPath + "/steps/" + field,
      "PUT",
      { expectedVersion: desk.version, data: { [field]: value } },
    ));
  }
  assert.equal(
    (await request(resetOwner, "/api/v1/me")).data.deskDraft.id,
    desk.id,
  );
  await request(resetOwner, deskPath + "/submit", "POST", {
    expectedVersion: desk.version,
  });
  const deskPreview = (await request(resetOwner, deskPath + "/result")).data;
  assert.equal(deskPreview.kind, "desk");
  assert.equal(deskPreview.summary.first.steps.length, 4);
  assert.ok(!("details" in deskPreview) && !("bmi" in deskPreview.summary));
  await request(owner, deskPath + "/result", "GET", undefined, 404);
  await request(
    resetOwner,
    deskPath + "/practice/1",
    "PUT",
    { completed: true, expectedVersion: 0 },
    403,
  );
  passed(
    "5 workday questions, first routine free, owner isolation and locked progress",
  );
  let { data: course } = await request(
    resetOwner,
    deskRoot,
    "POST",
    { schemaVersion: 4 },
    201,
  );
  const coursePath = deskRoot + "/" + course.id;
  for (const [key, value] of Object.entries({
    area: "back",
    station: "laptop",
    daily: 480,
    longest: 197,
    breaks: "rare",
    barrier: "none",
    place: "walk",
    omit: ["neck", "turn"],
    habit: "new",
    pace: "easy",
    length: "15",
  })) {
    ({ data: course } = await request(
      resetOwner,
      coursePath + "/steps/" + key,
      "PUT",
      { expectedVersion: course.version, data: { [key]: value } },
    ));
  }
  await request(resetOwner, coursePath + "/submit", "POST", {
    expectedVersion: course.version,
  });
  const freeCourse = (await request(resetOwner, coursePath + "/result")).data;
  assert.equal(freeCourse.summary.share, 41);
  assert.equal(freeCourse.summary.first.steps.length, 15);
  assert.ok(!("details" in freeCourse || "quick" in freeCourse.summary.first));
  passed(
    "11 workday answers, 197 minute bout, 15 minute preview without variants",
  );
  await request(resetOwner, "/pay", "POST", {
    eventId: randomUUID(),
    assessmentId: desk.id,
    planCode: "studio_30d",
  });
  const record = { completed: true, routine: "quiet", expectedVersion: 0 };
  for (let n = 0; n < 2; n++)
    await request(resetOwner, deskPath + "/practice/1", "PUT", record);
  const deskFull = (await request(resetOwner, deskPath + "/result")).data
    .details;
  assert.equal(deskFull.algorithmVersion, "workday-v1");
  assert.equal(deskFull.days.length, 5);
  assert.equal(deskFull.checkins[0].version, 1);
  assert.equal(deskFull.checkins[0].routine, "quiet");
  await request(
    resetOwner,
    deskPath + "/practice/1",
    "PUT",
    { ...record, routine: "quick" },
    409,
  );
  await request(resetOwner, deskPath + "/practice/1", "PUT", {
    completed: false,
    expectedVersion: 1,
  });
  passed("workday plan, five days, seated routine replay, conflict and undo");
  const paidCourse = (await request(resetOwner, coursePath + "/result")).data;
  assert.equal(paidCourse.details.algorithmVersion, "studio-workday-v2");
  assert.equal(paidCourse.details.days.length, 5);
  for (const d of paidCourse.details.days) {
    assert.equal(d.quick.length, 10);
    assert.equal(d.quiet.length, 15);
    assert.ok(
      ![...d.steps, ...d.quiet, ...d.quick].some((m) =>
        ["neck", "turn", "rise"].includes(m),
      ),
    );
  }
  await request(resetOwner, coursePath + "/practice/1", "PUT", {
    ...record,
    effort: "hard",
  });
  assert.equal(
    (await request(resetOwner, coursePath + "/result")).data.details.checkins[0]
      .effort,
    "hard",
  );
  await request(resetOwner, coursePath + "/practice/1", "PUT", {
    completed: false,
    expectedVersion: 1,
  });
  passed(
    "active entitlement, five courses, exclusions, variants and optional effort",
  );
  async function assessPortrait(length, area) {
    let { data: draft } = await request(
      resetOwner,
      deskRoot,
      "POST",
      { schemaVersion: 5 },
      201,
    );
    const path = deskRoot + "/" + draft.id;
    const answers = {
      area,
      station: "laptop",
      ready: "ok",
      daily: 480,
      longest: 197,
      breaks: "rare",
      tension: [2, 4, 7, 3],
      impact: "some",
      body: { age: 32, heightCm: 165, weightKg: 62.5, waistCm: 78 },
      sleepHours: 6.5,
      training: { moderateMinutes: 80, vigorousMinutes: 10, strengthDays: 1 },
      barrier: "meetings",
      place: "walk",
      omit: ["neck"],
      habit: "sometimes",
      priority: "release",
      pace: "steady",
      length,
    };
    for (const [key, value] of Object.entries(answers)) {
      ({ data: draft } = await request(
        resetOwner,
        path + "/steps/integrated",
        "PUT",
        { expectedVersion: draft.version, data: { [key]: value } },
      ));
    }
    await request(resetOwner, path + "/submit", "POST", {
      expectedVersion: draft.version,
    });
    return path;
  }
  const firstPortrait = await assessPortrait("10", "shoulders");
  const firstPlan = (await request(resetOwner, firstPortrait + "/result")).data;
  assert.equal(firstPlan.details.algorithmVersion, "studio-workday-v3");
  assert.equal(firstPlan.summary.insights.aerobic, 100);
  assert.equal(firstPlan.summary.active, 35);
  assert.equal(firstPlan.details.days[0].quick.length, 5);
  assert.equal(firstPlan.details.history.length, 1);
  passed(
    "18 integrated answers, 100 aerobic equivalent minutes, rest adjustment and 5-minute alternative",
  );
  const secondPortrait = await assessPortrait("5", "hands");
  const secondPlan = (await request(resetOwner, secondPortrait + "/result"))
    .data;
  assert.deepEqual(
    secondPlan.details.history.map((r) => r.tension),
    [null, 7],
  );
  assert.equal(secondPlan.details.days[0].steps.length, 5);
  assert.equal(
    (await request(resetOwner, firstPortrait + "/result")).data.details.history
      .length,
    1,
  );
  passed(
    "five-minute plan, observation history as of submission, area separation",
  );
  const crossOrigin = await raw("/api/v1/sessions", {
    method: "POST",
    body: {},
    origin: "https://other.example",
  });
  assert.equal(crossOrigin.status, 403);
  await crossOrigin.body?.cancel();
  passed("cross-origin writes rejected");
  await writeFile(
    resolve(out, "paid-session.json"),
    JSON.stringify(
      { base, ...owner, assessmentId: draft.id, payment },
      null,
      2,
    ),
    { mode: 0o600 },
  );
  Object.assign(evidence, {
    status: "passed",
    algorithmVersion: full.details.algorithmVersion,
    estimatedDays: full.details.estimatedDays,
    sessionId: owner.sessionId,
    assessmentId: draft.id,
    expiresAt: payment.subscription.expiresAt,
  });
} catch (error) {
  // Assertion messages compare statuses or synthetic report values, never cookies.
  evidence.status = "failed";
  evidence.error = error instanceof Error ? error.message : "Unknown failure";
  console.error(evidence.error);
  process.exitCode = 1;
} finally {
  evidence.completedAt = new Date().toISOString();
  await writeFile(
    resolve(out, "evidence.json"),
    JSON.stringify(evidence, null, 2),
  );
  console.log(
    `Evidence saved under ${values.out}. Session credential is private; not printed.`,
  );
}
