import { test, expect } from "@playwright/test";
test("start without a session, pause and finish five minutes without writing", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");
  await page.getByRole("button", { name: "跟练肩颈松一松" }).click();
  const player = page.getByRole("dialog");
  await player.getByRole("button", { name: "开始计时" }).click();
  await page.clock.fastForward(46500);
  await expect(player).toContainText("歇一会儿");
  await player.getByRole("button", { name: "暂停" }).click();
  await page.clock.fastForward(65000);
  await expect(player).toContainText("歇一会儿");
  await player.getByRole("button", { name: "关闭跟练" }).click();
  await page.reload();
  await page.getByRole("button", { name: "跟练肩颈松一松" }).click();
  await expect(player).toContainText("歇一会儿");
  await player.getByRole("button", { name: "继续" }).click();
  await page.clock.fastForward(255000);
  await expect(player).toContainText("今天就练到这儿");
  await player.getByRole("button", { name: "结束练习" }).click();
  expect((await page.request.get("/api/v1/me")).status()).toBe(401);
});
test("workday funnel resumes, edits, unlocks and tracks a seated alternative", async ({
  page,
}) => {
  await page.request.post("/api/v1/sessions", { data: {} });
  await page.request.post("/api/v1/assessments", {
    data: { schemaVersion: 3 },
  });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.getByRole("link", { name: "继续旧版短练测评" }).click();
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
      await page.getByRole("link", { name: "继续旧版短练测评" }).click();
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

test("personalized course, custom bout, review, unlock and feedback", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const next = () => button("下一步").click();
  const radio = async (name: RegExp) => {
    await page.getByRole("radio", { name }).check();
    await next();
  };
  await page.goto("/");
  await button("定制我的课程").click();
  await radio(/肩膀和脖子/);
  await radio(/笔记本/);
  await page.getByRole("radio", { name: /不确定/ }).check();
  await expect(button("下一步")).toBeDisabled();
  await radio(/已满 18/);
  await button("8 小时").click();
  await next();
  await page.getByLabel("小时", { exact: true }).fill("9");
  await expect(button("下一步")).toBeDisabled();

  await page.getByLabel("小时", { exact: true }).fill("3");
  await page.getByLabel("分钟", { exact: true }).fill("17");
  await next();
  await expect(page.getByRole("heading", { name: /多久能起来/ })).toBeVisible();
  await page.goto("/");
  await button("继续工位测评").click();
  await radio(/超过一小时/);
  for (const [i, v] of [2, 4, 7, 3].entries())
    await page
      .locator(".ratings")
      .nth(i)
      .getByRole("button", { name: String(v), exact: true })
      .click();
  await next();
  await radio(/1 或 2 天/);
  await page.getByLabel("身高", { exact: true }).fill("165");
  await page.getByLabel("体重", { exact: true }).fill("62.5");
  await page.getByLabel("腰围", { exact: true }).fill("78");
  await next();
  await page.getByLabel("每天平均睡眠").fill("6.5");
  await next();
  await page.getByLabel(/中等强度/).fill("80");
  await page.getByLabel(/高强度/).fill("10");
  await page.getByLabel(/力量训练/).fill("1");
  await next();
  await radio(/没什么阻碍/);
  await radio(/一段路/);
  await page.getByRole("checkbox", { name: "转头" }).check();
  await next();
  await radio(/每周 1/);
  await radio(/多动一动/);
  await radio(/连贯一点/);
  await page.getByRole("radio", { name: "5 分钟", exact: true }).check();
  await button("核对资料").click();
  await page.getByRole("button", { name: /单次时长/ }).click();
  await page.getByRole("radio", { name: "15 分钟" }).check();
  await button("保存修改").click();
  await button("查看报告和第一节课").click();
  await expect(page.locator(".personal-review")).toContainText(
    "下班时，肩颈最紧",
  );
  await expect(page.locator(".personal-review")).toContainText("还差 50 分钟");
  await expect(page.locator(".featured-class")).toContainText("35 秒");
  await expect(page.locator(".desk-notes")).toContainText("41%");
  await expect(page.locator(".figures")).toContainText("3 小时 17 分钟");
  await expect(page.locator(".segments")).not.toContainText("轻轻转头");
  await page.getByRole("link", { name: "解锁五日课表" }).click();
  await expect(page.locator(".course-buy")).toContainText("每天 15 分钟");
  await button("模拟支付并解锁").click();
  await button("全坐姿").click();
  await expect(page.locator(".segments")).not.toContainText("扶椅提踵");
  await button("有点累").click();
  await button("标记已完成").click();
  await expect(page.locator(".course-feedback")).toContainText(
    "全坐姿 · 有点累",
  );
  await page.reload();
  await expect(page.locator(".coach")).toContainText("有点累");
  await page.locator(".days-strip button").first().click();
  await button("撤销记录").click();
  await expect(page.locator(".course-meter")).toContainText("已完成 0 / 5 节");
  await button("5 分钟版").click();
  await expect(page.locator(".featured-class")).toContainText("5 分钟");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
