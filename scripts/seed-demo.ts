import "dotenv/config";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { createSession } from "../src/server/session";
import { db } from "../src/server/db";
import {
  startAssessment,
  saveStep,
  submitAssessment,
} from "../src/server/assessment-service";
import { processDemoPayment } from "../src/server/payment-service";
import { standard } from "../tests/fixtures";
import { steps } from "../src/domain/assessment";

if (process.env.DEMO_PAYMENTS_ENABLED !== "true")
  throw new Error(
    "Demo payments must be explicitly enabled before seeding synthetic demos.",
  );
const { session, token } = await createSession();
try {
  let a = await startAssessment(session.userId);
  for (const s of steps)
    a = await saveStep(session.userId, a.id, s.key, {
      expectedVersion: a.version,
      data: { [s.field]: standard[s.field] },
    });
  await submitAssessment(session.userId, a.id, { expectedVersion: a.version });
  const payment = await processDemoPayment(session.userId, {
    eventId: randomUUID(),
    assessmentId: a.id,
    planCode: "studio_30d",
  });
  await mkdir(".local", { recursive: true });
  const credentials = {
    sessionId: session.id,
    assessmentId: a.id,
    cookie: `shuzhan_session=${token}`,
    payment,
  };
  await writeFile(
    ".local/paid-demo.json",
    JSON.stringify(credentials, null, 2),
  );
  console.log(
    "Created a synthetic paid demo. Credentials saved to ignored .local/paid-demo.json (not printed).",
  );
  console.log(`sessionId: ${session.id}\nassessmentId: ${a.id}`);
} finally {
  await db.$disconnect();
}
