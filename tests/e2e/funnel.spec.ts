import { test, expect } from "@playwright/test";
import { steps } from "../../src/domain/assessment";
import { standard } from "../fixtures";

test("complete funnel survives interruption and unlocks after a demo payment", async ({
  page,
  context,
}) => {
  let progressReads = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/v1/me") progressReads++;
  });
  await page.goto("/");
  await page.getByRole("button", { name: "开始身体测评" }).click();
  await page.getByRole("radio", { name: /轻盈一点/ }).click();
  await page.getByRole("button", { name: "保存并继续" }).click();
  await page.getByRole("radio", { name: /女性参数/ }).click();
  await page.getByRole("button", { name: "保存并继续" }).click();
  await page.getByRole("spinbutton").fill("30");
  await page.getByRole("button", { name: "保存并继续" }).click();
  await expect(page).toHaveURL(/quiz\/height/);
  expect(progressReads).toBe(1);
  // Close the page, then return with the same session cookies.
  const resumed = await context.newPage();
  await page.close();
  await resumed.goto("/");
  await resumed.getByRole("button", { name: "继续我的测评" }).click();
  await expect(resumed).toHaveURL(/quiz\/height/);
  for (const [label, value, nextStep] of [
    ["你的身高是多少？", "165", "weight"],
    ["你目前的体重是多少？", "70", "target"],
    ["你期待的目标体重是？", "65", "exercise"],
  ]) {
    await resumed.getByRole("spinbutton", { name: label }).fill(value);
    await resumed.getByRole("button", { name: "保存并继续" }).click();
    await expect(resumed).toHaveURL(new RegExp(`quiz/${nextStep}$`));
  }
  await resumed.getByRole("radio", { name: /偶尔动一动/ }).click();
  await resumed.getByRole("button", { name: "保存并继续" }).click();
  await resumed.getByRole("radio", { name: /轻度活动/ }).click();
  await resumed.getByRole("button", { name: "保存并继续" }).click();
  for (const [step, value] of [
    ["waist", "84"],
    ["moderate", "90"],
    ["vigorous", "15"],
    ["strength", "1"],
    ["sitting", "8.5"],
    ["sleep", "6.5"],
  ]) {
    await expect(resumed).toHaveURL(new RegExp("quiz/" + step + "$"));
    await resumed
      .locator(".step-illustration img")
      .evaluate((el: HTMLImageElement) => el.decode());
    await resumed.getByRole("spinbutton").fill(value);
    await resumed
      .getByRole("button", {
        name: step === "sleep" ? "检查我的答案" : "保存并继续",
      })
      .click();
  }
  await resumed.getByRole("button", { name: "生成我的免费报告" }).click();
  await expect(
    resumed.getByText("免费健康摘要", { exact: true }),
  ).toBeVisible();
  const resultUrl = resumed.url(),
    id = resultUrl.split("/").at(-1);
  const preview = await (
    await context.request.get(`/api/v1/assessments/${id}/result`)
  ).json();
  expect(preview).not.toHaveProperty("details");
  await expect(resumed.locator(".body-report")).toHaveCount(0);
  await resumed.reload();
  await expect(
    resumed.getByText("免费健康摘要", { exact: true }),
  ).toBeVisible();
  await resumed.getByRole("link", { name: "查看完整报告方案" }).click();
  await resumed.getByRole("button", { name: "模拟支付并解锁" }).click();
  await expect(
    resumed.getByText("完整报告已解锁", { exact: true }),
  ).toBeVisible();
  await expect(resumed.getByText("1660", { exact: true })).toBeVisible();
  await expect(resumed.locator(".body-report")).toContainText("120 分钟");
  await expect(resumed.locator(".body-report")).toContainText("0.509");
  await resumed.getByRole("button", { name: "调整减半" }).click();
  await expect(resumed.locator(".trend-controls")).toContainText(
    "两年内未达目标",
  );
  await resumed.getByRole("button", { name: "本次调整" }).click();
  await expect(
    resumed.getByRole("img", { name: /体重估算曲线/ }),
  ).toBeVisible();
  await resumed.reload();
  await expect(
    resumed.getByText("完整报告已解锁", { exact: true }),
  ).toBeVisible();
  expect(
    await resumed.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await resumed.screenshot({
    path: `test-results/full-report-${test.info().project.name}.png`,
    fullPage: true,
  });
  // The subscription covers a later assessment; the UI explains the direct unlock.
  let next = await (
    await context.request.post("/api/v1/assessments", { data: {} })
  ).json();
  for (const step of steps) {
    const saved = await context.request.put(
      `/api/v1/assessments/${next.id}/steps/${step.key}`,
      {
        data: {
          expectedVersion: next.version,
          data: { [step.field]: standard[step.field] },
        },
      },
    );
    expect(saved.status()).toBe(200);
    next = await saved.json();
  }
  expect(
    (
      await context.request.post(`/api/v1/assessments/${next.id}/submit`, {
        data: { expectedVersion: next.version },
      })
    ).status(),
  ).toBe(200);
  await resumed.goto(`/results/${next.id}`);
  await expect(
    resumed.getByText(/当前浏览器的 30 天模拟权益仍有效/),
  ).toBeVisible();
  await resumed
    .getByRole("button", { name: "用全新演示身份体验免费到解锁流程" })
    .click();
  await resumed.getByRole("button", { name: "取消", exact: true }).click();
  expect(
    (await (await context.request.get("/api/v1/me")).json()).subscription
      .active,
  ).toBe(true);
  await resumed
    .getByRole("button", { name: "用全新演示身份体验免费到解锁流程" })
    .click();
  await resumed.getByRole("button", { name: "确认，使用全新演示身份" }).click();
  await expect(resumed).toHaveURL(/quiz\/goal$/);
  await expect(resumed.getByRole("radio").first()).toBeVisible();
  const clean = await (await context.request.get("/api/v1/me")).json();
  expect(clean.subscription.active).toBe(false);
  expect(clean.latestReportId).toBeNull();
  expect(clean.draft.answers).toEqual({});
  expect(
    (
      await context.request.get(`/api/v1/assessments/${next.id}/result`)
    ).status(),
  ).toBe(404);
});

for (const [goalLabel, feedback] of [
  ["更有力量", "力量不等于体重增加"],
  ["保持好状态", "状态和习惯同样重要"],
]) {
  test(`${goalLabel} accepts a lower target, gives relevant feedback, and updates the character`, async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "开始身体测评" }).click();
    await page.getByRole("radio", { name: new RegExp(goalLabel) }).click();
    await expect(page.getByRole("status")).toContainText(feedback);
    const art = page.locator(".step-illustration");
    await expect(art).toHaveAttribute("data-scene", "goal");
    await page.getByRole("button", { name: "保存并继续" }).click();
    await page.getByRole("radio", { name: /男性参数/ }).click();
    await expect(art).toHaveAttribute("data-character", "male");
    const maleDrawing = await art.innerHTML();
    await page.getByRole("radio", { name: /女性参数/ }).click();
    await expect(art).toHaveAttribute("data-character", "female");
    expect(await art.innerHTML()).not.toBe(maleDrawing);
    await page.getByRole("button", { name: "保存并继续" }).click();
    for (const [scene, value] of [
      ["age", "30"],
      ["height", "165"],
      ["weight", "70"],
      ["target", "65"],
    ]) {
      await expect(art).toHaveAttribute("data-scene", scene);
      await expect(art).toHaveAttribute("data-character", "female");
      await page.getByRole("spinbutton").fill(value);
      await expect(page.getByRole("status")).not.toBeEmpty();
      if (scene === "target") {
        await expect(page.getByRole("status")).toContainText("可以继续");
        await page.screenshot({
          path: `test-results/${goalLabel}-target-${test.info().project.name}.png`,
          fullPage: true,
        });
      }
      await page.getByRole("button", { name: "保存并继续" }).click();
    }
    await expect(page).toHaveURL(/quiz\/exercise$/);
    await page.getByRole("radio", { name: /偶尔动一动/ }).click();
    await page.getByRole("button", { name: "保存并继续" }).click();
    await page.getByRole("radio", { name: /轻度活动/ }).click();
    await page.getByRole("button", { name: "保存并继续" }).click();
    for (const step of [
      "waist",
      "moderate",
      "vigorous",
      "strength",
      "sitting",
      "sleep",
    ]) {
      await expect(page).toHaveURL(new RegExp("quiz/" + step + "$"));
      await page.getByRole("button", { name: "暂时跳过" }).click();
    }
    await page.getByRole("button", { name: "生成我的免费报告" }).click();
    await expect(page.getByText("免费健康摘要", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "查看完整报告方案" }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });
}

test("a slow initial read uses neutral loading copy and saves do not trigger another progress read", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "开始身体测评" }).click();
  await expect(page.getByRole("radio").first()).toBeVisible();
  let release: (() => void) | undefined;
  let intercepted!: () => void;
  const pending = new Promise<void>((resolve) => {
    intercepted = resolve;
  });
  await page.route(
    "**/api/v1/me",
    async (route) => {
      intercepted();
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      await route.continue();
    },
    { times: 1 },
  );
  const navigation = page.reload();
  await pending;
  try {
    await expect(page.getByRole("status")).toHaveText("正在加载…");
    await expect(page.getByText("正在找回你的进度…")).toHaveCount(0);
  } finally {
    release?.();
  }
  await navigation;
  await expect(page.getByRole("radio").first()).toBeVisible();
});

test("a stale tab resolves a version conflict without overwriting another tab", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "开始身体测评" }).click();
  await expect(page.getByRole("radio").first()).toBeVisible();
  const state = await (await page.request.get("/api/v1/me")).json();
  const changed = await context.request.put(
    `/api/v1/assessments/${state.draft.id}/steps/goal`,
    { data: { expectedVersion: 0, data: { goal: "gain" } } },
  );
  expect(changed.status()).toBe(200);
  await page.getByRole("radio", { name: /轻盈一点/ }).click();
  await page.getByRole("button", { name: "保存并继续" }).click();
  await expect(
    page.getByRole("button", { name: "载入最新答案" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "载入最新答案" }).click();
  await expect(page.getByRole("radio", { name: /更有力量/ })).toBeChecked();
  await page.getByRole("radio", { name: /轻盈一点/ }).click();
  await page.getByRole("button", { name: "保存并继续" }).click();
  await expect(page).toHaveURL(/quiz\/sex$/);
  const saved = await (await page.request.get("/api/v1/me")).json();
  expect(saved.draft.answers.goal).toBe("lose");
  expect(saved.draft.version).toBe(2);
});

test("input feedback, unsaved values, and direct result access are handled", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "开始身体测评" }).click();
  await page.getByRole("button", { name: "保存并继续" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "请选择" }),
  ).toBeVisible();
  const state = await (await page.request.get("/api/v1/me")).json();
  await page.goto("/quiz/age");
  await page.getByRole("spinbutton").fill("1");
  await page.getByRole("button", { name: "保存并继续" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "18–80" }),
  ).toBeVisible();
  await page.getByRole("spinbutton").fill("35");
  await page.reload();
  await expect(page.getByRole("spinbutton")).toHaveValue("");
  const separate = await browser.newContext();
  const otherPage = await separate.newPage();
  await otherPage.goto(`http://localhost:3101/results/${state.draft.id}`);
  await expect(
    otherPage.getByRole("alert").filter({ hasText: "会话" }),
  ).toBeVisible();
  await separate.close();
});

test("a failed save keeps the answer and retries without falsely advancing", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "开始身体测评" }).click();
  await page.getByRole("radio", { name: /轻盈一点/ }).click();
  await page.route(
    "**/api/v1/assessments/*/steps/goal",
    (route) => route.abort("failed"),
    { times: 1 },
  );
  await page.getByRole("button", { name: "保存并继续" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "网络暂时不稳定" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/quiz\/goal$/);
  await expect(page.getByRole("radio", { name: /轻盈一点/ })).toBeChecked();
  const before = await (await page.request.get("/api/v1/me")).json();
  expect(before.draft.answers).toEqual({});
  await page.getByRole("button", { name: "保存并继续" }).click();
  await expect(page).toHaveURL(/quiz\/sex$/);
  const after = await (await page.request.get("/api/v1/me")).json();
  expect(after.draft.answers.goal).toBe("lose");
});

test("starting again after the cookie disappears creates a fresh identity without a retry loop", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "开始身体测评" }).click();
  await expect(page.getByRole("radio").first()).toBeVisible();
  const original = await (await page.request.get("/api/v1/me")).json();
  await page.getByRole("link", { name: "舒展 Studio 首页" }).click();
  await expect(
    page.getByRole("button", { name: "继续我的测评" }),
  ).toBeVisible();
  await context.clearCookies();
  await page.getByRole("button", { name: "继续我的测评" }).click();
  await expect(page.getByRole("radio").first()).toBeVisible();
  const fresh = await (await page.request.get("/api/v1/me")).json();
  expect(fresh.sessionId).not.toBe(original.sessionId);
  expect(fresh.draft.id).not.toBe(original.draft.id);
  expect(fresh.draft.answers).toEqual({});
});

test("example is reversible and isolated from the assessment", async ({
  page,
  context,
}) => {
  const writes: string[] = [];
  page.on("request", (r) => {
    if (["POST", "PUT"].includes(r.method())) writes.push(r.url());
  });
  await page.goto("/");
  await page
    .locator(".cover-art img")
    .evaluate((img: HTMLImageElement) => img.decode());
  // Home records only a page count. The standalone sample must never send mutations.
  await expect.poll(() => writes.length).toBe(1);
  expect(new URL(writes[0]).pathname).toBe("/api/v1/signals");
  writes.length = 0;
  await page.getByRole("link", { name: "先看报告示例" }).click();
  await page.getByRole("button", { name: "标记完成" }).click();
  await expect(page.getByText("已完成 1 / 3 次")).toBeVisible();
  await page.getByRole("button", { name: "免费摘要", exact: true }).click();
  await expect(page.getByText("第一周练习表")).toHaveCount(0);
  await page.getByRole("button", { name: "查看完整示例" }).click();
  await expect(page.getByText("已完成 0 / 3 次")).toBeVisible();
  await expect(page.getByText("第一周练习表")).toBeVisible();
  await page.getByRole("button", { name: /第 2 天，休息/ }).click();
  await expect(page.getByRole("button", { name: "标记完成" })).toHaveCount(0);
  await page.getByRole("slider").press("End");
  await expect(page.locator(".scrub output")).toContainText("278 天后");
  await expect(page.locator(".same-day")).toContainText("67.5");
  await page.getByRole("button", { name: "调整减半" }).click();
  await page.getByRole("slider").press("End");
  await expect(page.locator(".same-day")).toContainText("停止推演");
  await expect(page.locator(".scrub output")).toContainText("730 天后");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".paper-week article")).toHaveCount(3);
  await expect(page.locator(".paper-week")).toBeVisible();
  await expect(page.locator(".report-grid")).toBeHidden();
  expect(writes).toEqual([]);
  expect((await context.request.get("/api/v1/me")).status()).toBe(401);
});

test("one-step edits, time limits, payment and practice recovery with a lost acknowledgement", async ({
  page,
  context,
}) => {
  const req = context.request;
  await req.post("/api/v1/sessions", { data: {} });
  let draft = await (
    await req.post("/api/v1/assessments", { data: {} })
  ).json();
  for (const step of steps)
    draft = await (
      await req.put(`/api/v1/assessments/${draft.id}/steps/${step.key}`, {
        data: {
          expectedVersion: draft.version,
          data: { [step.field]: standard[step.field] },
        },
      })
    ).json();
  await page.goto("/review");
  await page.getByRole("link", { name: /我的目标/ }).click();
  await page.getByRole("radio", { name: /更有力量/ }).click();
  await page.getByRole("button", { name: "保存并返回确认" }).click();
  await expect(page).toHaveURL(/review$/);
  await page.getByRole("button", { name: "10 分钟" }).click();
  await expect(page.getByText(/已保存 · 每次最多 10/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "10 分钟" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "生成我的免费报告" }).click();
  await expect(page.getByRole("heading", { name: "椅子坐站" })).toBeVisible();
  await page.getByRole("link", { name: "查看完整报告方案" }).click();
  await page.getByRole("button", { name: "模拟支付并解锁" }).click();
  await expect(page.getByText("计划共 30 分钟")).toBeVisible();
  await page.route(
    "**/practice/1",
    async (route) => {
      const response = await route.fetch();
      expect(response.status()).toBe(200);
      await route.abort("failed");
    },
    { times: 1 },
  );
  await page.getByRole("button", { name: "标记完成" }).click();
  await expect(
    page.getByRole("region", { name: "第一周练习" }).getByRole("alert"),
  ).toContainText("网络暂时不稳定");
  await expect(page.getByText("已完成 0 / 3 次")).toBeVisible();
  await page.getByRole("button", { name: "标记完成" }).click();
  await expect(page.getByText("已完成 1 / 3 次")).toBeVisible();
  await page.reload();
  await expect(page.getByText("已完成 1 / 3 次")).toBeVisible();
  await page.getByRole("button", { name: /第 1 天，椅子坐站/ }).click();
  await page.getByRole("button", { name: "撤销打卡" }).click();
  await expect(page.getByText("已完成 0 / 3 次")).toBeVisible();
  const report = await (
    await req.get(`/api/v1/assessments/${draft.id}/result`)
  ).json();
  await page.getByRole("link", { name: "全部历史报告" }).click();
  await page.getByRole("link", { name: /更有力量/ }).click();
  await expect(page.getByText("计划共 30 分钟")).toBeVisible();
  expect(report.details.checkins[0]).toEqual({
    day: 1,
    version: 2,
    completedAt: null,
  });
});
