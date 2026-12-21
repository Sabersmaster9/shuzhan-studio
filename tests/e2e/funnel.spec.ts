import { test, expect } from "@playwright/test";

test("complete funnel survives interruption and unlocks after a demo payment", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "找到我的舒展节奏" }).click();
  await page.getByRole("radio", { name: /轻盈一点/ }).click();
  await page.getByRole("button", { name: "保存并继续" }).click();
  await page.getByRole("radio", { name: /女性参数/ }).click();
  await page.getByRole("button", { name: "保存并继续" }).click();
  await page.getByRole("spinbutton").fill("30");
  await page.getByRole("button", { name: "保存并继续" }).click();
  await expect(page).toHaveURL(/quiz\/height/);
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
  await resumed.getByRole("button", { name: "检查我的答案" }).click();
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
});

test("input feedback, unsaved values, and direct result access are handled", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "找到我的舒展节奏" }).click();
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
  await page.getByRole("button", { name: "找到我的舒展节奏" }).click();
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
