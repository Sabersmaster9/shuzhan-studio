import { run, server, stop, testEnv } from "./test-support.mjs";
const env = testEnv();
await run("prisma", ["migrate", "deploy"], env);
const child = await server(env, 3101);
try {
  await run("vitest", ["run", "--project", "integration"], env);
} finally {
  await stop(child);
}
