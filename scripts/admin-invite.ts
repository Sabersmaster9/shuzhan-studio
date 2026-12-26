import "dotenv/config";
import { randomBytes, createHash } from "node:crypto";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import { db } from "../src/server/db";
const url = new URL(process.env.DATABASE_URL!);
const local = ["localhost", "127.0.0.1", "postgres"].includes(url.hostname);
if (!local && !process.argv.includes("--production"))
  throw Error("Remote target requires --production");
const path = ".local/" + (local ? "local" : "online") + "-admin.txt";
const code = randomBytes(24).toString("hex");
const digest = createHash("sha256").update(code).digest("hex");
const expiresAt = new Date(Date.now() + 7 * 86400000);
try {
  await mkdir(".local", { recursive: true });
  await writeFile(
    path,
    [
      "舒展 Studio · " + (local ? "本地" : "线上") + "管理员授权",
      "请用自己的新账号注册并妥善保管密码。在账号页展开「开通管理权限」，输入密码和下方一次性授权码。",
      "仅自己使用，请勿发给面试官。有效期至 " + expiresAt.toISOString(),
      "",
      code,
    ].join("\n"),
    { mode: 0o600, flag: "wx" },
  );
  try {
    await db.$transaction([
      db.studioInvite.deleteMany({ where: { expiresAt: { lt: new Date() } } }),
      db.studioInvite.create({ data: { digest, expiresAt } }),
    ]);
  } catch (e) {
    await unlink(path);
    throw e;
  }
  console.log(
    "One-use invite saved to " +
      path +
      " (expires " +
      expiresAt.toISOString() +
      ")",
  );
} finally {
  await db.$disconnect();
}
