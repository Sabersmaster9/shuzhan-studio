import { record } from "./metrics";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export function json(value: unknown, status = 200) {
  return NextResponse.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
}
export async function body(request: Request): Promise<unknown> {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > 8192)
    throw new ApiError(413, "BODY_TOO_LARGE", "请求内容过大。");
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = request.body?.getReader();
  if (reader) {
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 8192) {
          await reader.cancel();
          throw new ApiError(413, "BODY_TOO_LARGE", "请求内容过大。");
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
  }
  const text = Buffer.concat(chunks).toString("utf8");
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(400, "INVALID_JSON", "请求需要有效的 JSON。");
  }
}
export function checkOrigin(request: Request) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return;
  if (request.headers.get("sec-fetch-site") === "cross-site")
    throw new ApiError(403, "ORIGIN_REJECTED", "请从本站发起操作。");
  const origin = request.headers.get("origin");
  const allowed =
    process.env.APP_ORIGIN ??
    process.env.RENDER_EXTERNAL_URL ??
    new URL(request.url).origin;
  if (origin && origin !== allowed)
    throw new ApiError(403, "ORIGIN_REJECTED", "请从本站发起操作。");
  // Origin-less CLI clients are supported; browser writes require JSON to prevent form CSRF.
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  ) {
    throw new ApiError(415, "JSON_REQUIRED", "请使用 application/json。");
  }
}
export async function endpoint(
  request: Request,
  action: () => Promise<NextResponse>,
) {
  const start = performance.now();
  const requestId = randomUUID();
  try {
    checkOrigin(request);
    const response = await action();
    response.headers.set("X-Request-Id", requestId);
    record(request, response.status, performance.now() - start, requestId);
    return response;
  } catch (error) {
    let status = 500,
      code = "INTERNAL_ERROR",
      message = "暂时无法完成操作，请稍后重试。";
    let fieldErrors: Record<string, string[]> | undefined;
    if (error instanceof ApiError) ({ status, code, message } = error);
    else if (error instanceof z.ZodError) {
      status = 422;
      code = "VALIDATION_ERROR";
      message = "请检查输入内容及目标是否合理。";
      fieldErrors = {};
      for (const issue of error.issues) {
        const key = issue.path.join(".") || "form";
        (fieldErrors[key] ??= []).push(issue.message);
      }
    } else {
      // Never log answer payloads, cookies, or connection strings.
      console.error(
        JSON.stringify({
          requestId,
          event: "request_failed",
          kind: error instanceof Error ? error.name : "unknown",
        }),
      );
    }
    const response = json(
      {
        error: {
          code,
          message,
          ...(fieldErrors ? { fieldErrors } : {}),
          requestId,
        },
      },
      status,
    );
    response.headers.set("X-Request-Id", requestId);
    record(request, response.status, performance.now() - start, requestId);
    return response;
  }
}
