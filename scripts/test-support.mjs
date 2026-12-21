import "dotenv/config";
import { config } from "dotenv";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { setTimeout } from "node:timers/promises";
const require = createRequire(import.meta.url);
config({ path: ".env.test", quiet: true });

export function testEnv(port = 3101) {
  const url =
    process.env.TEST_DATABASE_URL ??
    "postgresql://postgres:postgres@localhost:54329/shuzhan_test?schema=public";
  const parsed = new URL(url);
  if (
    !["localhost", "127.0.0.1", "postgres"].includes(parsed.hostname) ||
    parsed.pathname !== "/shuzhan_test"
  ) {
    throw new Error(
      "Tests require a local dedicated database named shuzhan_test. Refusing the configured target.",
    );
  }
  return {
    ...process.env,
    DATABASE_URL: url,
    DIRECT_URL: url,
    TEST_DATABASE_URL: url,
    APP_ORIGIN: `http://localhost:${port}`,
    DEMO_PAYMENTS_ENABLED: "true",
    NEXT_TELEMETRY_DISABLED: "1",
    TEST_BASE_URL: `http://localhost:${port}`,
  };
}
function packageBin(name, key) {
  const path = require.resolve(`${name}/package.json`);
  const pkg = JSON.parse(readFileSync(path, "utf8"));
  return resolve(
    dirname(path),
    typeof pkg.bin === "string" ? pkg.bin : pkg.bin[key],
  );
}
export const bins = {
  prisma: packageBin("prisma", "prisma"),
  vitest: packageBin("vitest", "vitest"),
  next: packageBin("next", "next"),
  playwright: packageBin("@playwright/test", "playwright"),
};
export function run(bin, args, env = process.env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [bins[bin], ...args], {
      stdio: "inherit",
      env,
      windowsHide: true,
    });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`${bin} exited ${code}`)),
    );
  });
}
export async function stop(child) {
  if (child.exitCode !== null) return;
  if (process.platform === "win32")
    await new Promise((resolve) => {
      const killer = spawn(
        "taskkill",
        ["/pid", String(child.pid), "/T", "/F"],
        { stdio: "ignore", windowsHide: true },
      );
      killer.on("exit", resolve);
      killer.on("error", resolve);
    });
  else child.kill("SIGTERM");
}
export async function server(env, port) {
  try {
    const probe = await fetch(`${env.TEST_BASE_URL}/api/health`);
    if (probe.ok)
      throw new Error(`Port ${port} already in use. Stop that server first.`);
  } catch (e) {
    if (e.message?.includes("already in use")) throw e;
  }
  const child = spawn(
    process.execPath,
    [bins.next, "start", "-p", String(port)],
    { env, stdio: "inherit", windowsHide: true },
  );
  let failed = false;
  child.on("error", () => {
    failed = true;
  });
  for (let i = 0; i < 120; i++) {
    if (failed || child.exitCode !== null)
      throw new Error("Test server failed to start");
    try {
      if ((await fetch(`${env.TEST_BASE_URL}/api/health`)).ok) return child;
    } catch {
      /* Wait until the bounded readiness check succeeds. */
    }
    await setTimeout(500);
  }
  await stop(child);
  throw new Error("Test server readiness timeout");
}
