import { test, expect } from "@playwright/test";
test("start without a session, pause and finish one minute without writing", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");
  await page.getByRole("button", { name: "免费跟练 1 分钟" }).click();
  const player = page.getByRole("dialog");
  await player.getByRole("button", { name: "开始计时" }).click();
  await page.clock.fastForward(30500);
  await expect(player).toContainText("第 2 / 2 段");
  await player.getByRole("button", { name: "暂停" }).click();
  await page.clock.fastForward(65000);
  await expect(player).toContainText("第 2 / 2 段");
  await player.getByRole("button", { name: "继续计时" }).click();
  await page.clock.fastForward(31000);
  await expect(player).toContainText("这一轮结束了");
  await player.getByRole("button", { name: "结束本次练习" }).click();
  expect((await page.request.get("/api/v1/me")).status()).toBe(401);
});
test("workday funnel resumes, edits, unlocks and tracks a seated alternative", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("定制我的工位计划").click();
  for (const label of [
    /肩背发紧/,
    /超过 60 分钟/,
    /可以起身/,
    /2 分钟/,
    /一场会结束/,
  ]) {
    await page.getByRole("radio", { name: label }).check();
    await button("保存并继续").click();
    if (label.source === "超过 60 分钟") {
      await expect(
        page.getByRole("heading", { name: /方便离开/ }),
      ).toBeVisible();
      await page.goto("/");
      await button("继续工位测评").click();
    }
  }
  await page.getByRole("button", { name: /空档/ }).click();
  await page.getByRole("radio", { name: /3 分钟/ }).check();
  await button("保存修改").click();
  await button("生成我的工位方案").click();
  await expect(button("跟练 3 分钟")).toBeVisible();
  await expect(page.locator(".work-report")).not.toContainText("BMI");
  await page.getByRole("link", { name: "查看完整方案" }).click();
  await expect(page.locator(".checkout-copy")).toContainText("留出 3 分钟");
  await button("模拟支付并解锁").click();
  await button("座位版").click();
  await expect(page.locator(".session-content ol")).not.toContainText(
    "离座慢走",
  );
  await button("我已完成").click();
  await expect(page.locator(".desk-recap")).toContainText(
    "合计 3 分钟 · 其中 0 次",
  );
  await page.reload();
  await page.locator(".desk-days button").first().click();
  await expect(button("座位版")).toHaveAttribute("aria-pressed", "true");
  await button("撤销打卡").click();
  await expect(page.locator(".plan-count")).toContainText("已完成 0 / 5 次");
  await button("忙碌版").click();
  await expect(button("跟练 1 分钟")).toBeVisible();
  await page.locator(".calendar-box summary").click();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    button("下载日历").click(),
  ]);
  expect(file.suggestedFilename()).toMatch(/\.ics$/);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("link", { name: "全部历史报告" }).click();
  await expect(page.locator(".history-list")).toContainText("工位轻运动");
});
