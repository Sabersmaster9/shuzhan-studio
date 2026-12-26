export class RequestError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string[]>,
    public requestId?: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  options: { method?: string; data?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const response = await fetch(path, {
    method: options.method ?? "GET",
    credentials: "same-origin",
    cache: "no-store",
    signal: options.signal,
    headers:
      options.data === undefined ? {} : { "Content-Type": "application/json" },
    body: options.data === undefined ? undefined : JSON.stringify(options.data),
  }).catch((error) => {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new RequestError(
      0,
      "NETWORK_ERROR",
      "网络暂时不稳定。已填写的内容还在，请重新尝试保存。",
    );
  });
  const value = await response.json().catch(() => {
    throw new RequestError(
      response.status,
      "INVALID_RESPONSE",
      "服务暂时没有返回有效响应，请稍后重试。",
    );
  });
  if (!response.ok) {
    const error = value.error ?? {};
    throw new RequestError(
      response.status,
      error.code ?? "REQUEST_FAILED",
      error.message ?? "暂时无法完成操作，请重试。",
      error.fieldErrors,
      error.requestId,
    );
  }
  return value as T;
}
export type Me = {
  account?: import("@/domain/studio").Account;
  integratedDraft?: import("@/domain/integrated").IntegratedDraft;
  courseDraft?: import("@/domain/course").CourseDraft;
  deskDraft?: import("@/domain/desk").DeskDraft;
  sessionId: string;
  draft: import("@/domain/assessment").AssessmentDTO | null;
  latestReportId: string | null;
  subscription: { active: boolean; expiresAt: string | null };
};
