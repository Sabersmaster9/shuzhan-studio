import { run, testEnv } from "./test-support.mjs";
const env = testEnv();
await run("prisma", ["migrate", "deploy"], env);
await run("next", ["start", "-p", "3101"], env);
