import { test, expect } from "@playwright/test";
import { randomBytes, randomUUID } from "node:crypto";
test("guest registration keeps a draft and login restores it across devices", async ({
  page,
  browser,
}) => {
  const name = "m" + randomBytes(6).toString("hex"),
    password = randomUUID();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await button("定制我的课程").click();
  await page.getByRole("radio", { name: "腰背" }).check();
  await button("下一步").click();
  await expect(page.getByRole("heading", { name: /用什么工作/ })).toBeVisible();
  await page.getByRole("link", { name: "登录" }).click();
  await button("注册").click();
  await page.locator("input[name=username]").fill(name);
  await page.locator("input[name=password]").fill(password);
  await button("创建账户").click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  const other = await browser.newPage();
  try {
    await other.goto("/account");
    await other.locator("input[name=username]").fill(name);
    await other.locator("input[name=password]").fill(password);
    await other.getByRole("button", { name: "登录", exact: true }).click();
    await other.getByRole("link", { name: "继续工位测评" }).click();
    await expect(
      other.getByRole("heading", { name: /用什么工作/ }),
    ).toBeVisible();
    await button("退出所有设备").click();
    await expect(page).toHaveURL(/\/$/);
    expect((await other.request.get("/api/v1/me")).status()).toBe(401);
  } finally {
    await other.close();
  }
});
test("the public console uses isolated examples with a usable editor, chart and CSV", async ({
  page,
}) => {
  const writes: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/v1/admin")) writes.push(r.url());
  });
  await page.goto("/admin");
  await expect(page.getByText(/全部为虚构样例/)).toBeVisible();
  await page.getByRole("button", { name: "30 天" }).click();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "导出 CSV" }).click(),
  ]);
  expect(file.suggestedFilename()).toMatch(/\.csv$/);
  await page.getByRole("button", { name: "内容管理" }).click();
  await page.getByLabel("课程名称").fill("演示编辑");
  await page.getByRole("button", { name: "发布更新" }).click();
  await page.getByRole("button", { name: "确认操作" }).click();
  await expect(page.getByRole("status")).toContainText("未写入");
  await expect(page.getByLabel("课程名称")).not.toHaveValue("演示编辑");
  expect(writes).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("privacy preference leaves the homepage and trial functional without analytics", async ({
  page,
}) => {
  const stats: string[] = [];
  page.on("request", (req) => {
    if (req.url().endsWith("/signals")) stats.push(req.url());
  });
  await page.goto("/account");
  await page.getByLabel("关闭此浏览器的使用统计").check();
  await page.goto("/");
  await page.getByRole("button", { name: "跟练肩颈松一松" }).click();
  await page.getByRole("button", { name: "开始计时" }).click();
  await page.getByRole("button", { name: "暂停" }).click();
  expect(stats).toEqual([]);
});
