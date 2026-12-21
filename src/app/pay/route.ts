import type { NextRequest } from "next/server";
import { body, endpoint, json } from "@/server/http";
import { requireSession } from "@/server/session";
import { processDemoPayment } from "@/server/payment-service";

export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  return endpoint(request, async () => {
    const session = await requireSession(request);
    return json(await processDemoPayment(session.userId, await body(request)));
  });
}
