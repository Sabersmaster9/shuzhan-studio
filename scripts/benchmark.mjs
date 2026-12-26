import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import pg from "pg";
import { chromium } from "@playwright/test";
import { server, stop, testEnv } from "./test-support.mjs";
import assert from "node:assert/strict";

const env = testEnv(3122);
const client = new pg.Client({ connectionString: env.DATABASE_URL });
const values = {
  createdAt: new Date().toISOString(),
  target: "local shuzhan_test, Next.js production build",
  node: process.version,
};
const distribution = (times) => {
  const ordered = [...times].sort((a, b) => a - b);
  const p = (v) =>
    Number(ordered[Math.ceil(ordered.length * v) - 1].toFixed(3));
  return { p50: p(0.5), p95: p(0.95), p99: p(0.99) };
};
async function compareIndex() {
  await client.query("BEGIN");
  try {
    // A connection-local synthetic projection; never change indexes on an application table.
    await client.query(`CREATE TEMP TABLE cohort_bench ON COMMIT DROP AS
 SELECT gen_random_uuid() AS id, (i%4)+1 AS "schemaVersion", now()-i*interval '5 minutes' AS "createdAt",jsonb_build_object('length',12) AS course FROM generate_series(1,100000)i`);
    await client.query("ANALYZE cohort_bench");
    const sql = `EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) SELECT course->>'length',count(*) FROM cohort_bench WHERE "schemaVersion"=4 AND "createdAt">=now()-interval '7 days' GROUP BY 1`;
    async function measure() {
      const samples = [];
      let plan;
      for (let i = 0; i < 24; i++) {
        const result = (await client.query(sql)).rows[0]["QUERY PLAN"][0];
        if (i > 2) samples.push(result["Execution Time"]);
        plan = result.Plan;
      }
      const stages = [];
      function visit(node) {
        stages.push(node["Node Type"]);
        for (const child of node.Plans ?? []) visit(child);
      }
      visit(plan);
      return { stages, ...distribution(samples) };
    }
    const before = await measure();
    await client.query(
      'CREATE INDEX bench_idx ON cohort_bench("schemaVersion","createdAt")',
    );
    const after = await measure();
    return { rows: 100000, samples: 21, unit: "ms", before, after };
  } finally {
    await client.query("ROLLBACK");
  }
}
async function web() {
  const browser = await chromium.launch();
  const require = createRequire(import.meta.url);
  const vitals = readFileSync(
    require.resolve("next/dist/compiled/web-vitals"),
    "utf8",
  );
  try {
    const scores = [];
    for (const width of [390, 1360]) {
      for (let i = 0; i < 3; i++) {
        const page = await browser.newPage({
          baseURL: env.TEST_BASE_URL,
          viewport: { width, height: 880 },
          isMobile: width < 500,
        });
        await page.addInitScript({
          content: `(()=>{const __dirname='.',module={exports:{}}; ${vitals};
 window.benchScores={};
 for(const k of ["LCP","INP","CLS"])module.exports["on"+k](m=>window.benchScores[k]=m.value,{reportAllChanges:true});
 localStorage.setItem("studio:analytics","off");
 })()`,
        });
        await page.goto("/");
        await page.getByRole("button", { name: "定制我的课程" }).waitFor();
        await page.locator(".cover-art img").evaluate((i) => i.decode());
        await page.waitForTimeout(350);
        await page.getByRole("button", { name: "跟练肩颈松一松" }).click();
        await page.getByRole("button", { name: "开始计时" }).click();
        await page.waitForTimeout(350);
        await page.getByRole("button", { name: "暂停" }).click();
        await page.getByRole("button", { name: "关闭跟练" }).click();
        await page.waitForTimeout(700);
        const measured = await page.evaluate(() => window.benchScores);
        assert.ok(
          Number.isFinite(measured?.LCP) &&
            Number.isFinite(measured?.CLS) &&
            Number.isFinite(measured?.INP),
          "Missing lab metrics " + JSON.stringify(measured),
        );
        scores.push({
          width,
          ...measured,
        });
        await page.close();
      }
    }
    return scores;
  } finally {
    await browser.close();
  }
}
async function requests() {
  const base = env.TEST_BASE_URL + "/api/v1/";
  const res = await fetch(base + "sessions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(res.status, 201);
  const { sessionId } = await res.json();
  const cookie = res.headers.get("set-cookie").split(";")[0];
  const row = await client.query('SELECT "userId" FROM sessions WHERE id=$1', [
    sessionId,
  ]);
  const userId = row.rows[0].userId;
  try {
    const request = async (path, data, method = data ? "POST" : "GET") => {
      const response = await fetch(base + path, {
        method,
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      assert.ok(response.ok, "HTTP " + response.status);
      return response.json();
    };
    let draft = await request("assessments", { schemaVersion: 4 });
    const path = "assessments/" + draft.id;
    for (const [key, v] of Object.entries({
      area: "all",
      station: "monitor",
      daily: 405,
      longest: 105,
      breaks: "often",
      barrier: "none",
      place: "chair",
      omit: [],
      habit: "weekly",
      pace: "easy",
      length: "12",
    })) {
      draft = await request(
        path + "/steps/" + key,
        { expectedVersion: draft.version, data: { [key]: v } },
        "PUT",
      );
    }
    await request(path + "/submit", { expectedVersion: draft.version });
    const routes = ["me", "assessments", path + "/result"];
    const rows = [];
    for (const concurrent of [1, 5, 15]) {
      const groups = routes.map(() => []);
      let failures = 0;
      const read = async (i) => {
        const start = performance.now(),
          idx = i % routes.length;
        try {
          const r = await request(routes[idx]);
          if (idx === 2) assert.equal(r.kind, "course");
          groups[idx].push(performance.now() - start);
        } catch {
          failures++;
        }
      };
      for (let i = 0; i < 12; i++) await read(i);
      groups.forEach((g) => g.splice(0));
      assert.equal(failures, 0);
      const start = performance.now();
      await Promise.all(
        Array.from({ length: concurrent }, async (_, n) => {
          for (let j = n; j < 300; j += concurrent) await read(j);
        }),
      );
      const elapsed = performance.now() - start;
      assert.equal(failures, 0);
      rows.push({
        concurrent,
        requests: 300,
        failures,
        requestsPerSecond: Math.round(300000 / elapsed),
        ...distribution(groups.flat()),
        endpoints: Object.fromEntries(
          groups.map((times, i) => [
            ["me", "history", "result"][i],
            distribution(times),
          ]),
        ),
      });
    }
    return rows;
  } finally {
    await client.query("DELETE FROM users WHERE id=$1", [userId]);
  }
}
await client.connect();
let app;
try {
  values.postgres = (
    await client.query("SHOW server_version")
  ).rows[0].server_version;
  values.index = await compareIndex();
  app = await server(env, 3122);
  values.http = await requests();
  values.browser = await web();
  mkdirSync("output", { recursive: true });
  writeFileSync(
    "output/benchmark.json",
    JSON.stringify(values, null, 2) + "\n",
  );
  console.log(JSON.stringify(values));
} finally {
  if (app) await stop(app);
  await client.end();
}
