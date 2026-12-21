import { run, server, stop, testEnv } from "./test-support.mjs";
const env = testEnv();
await run("vitest", ["run", "--project", "unit"], env);
await run("prisma", ["generate"], env);
await run("next", ["build"], env);
await run("prisma", ["migrate", "deploy"], env);
const child = await server(env, 3101);
try {
  await run("vitest", ["run", "--project", "integration"], env);
  await run("playwright", ["test"], { ...env, E2E_SERVER_RUNNING: "true" });
} finally {
  await stop(child);
}
