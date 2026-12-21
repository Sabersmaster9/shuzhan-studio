import { afterEach, describe, expect, it, vi } from "vitest";
import { checkOrigin } from "../../src/server/http";

afterEach(() => vi.unstubAllEnvs());

function write(origin: string) {
  return new Request("http://internal:10000/api/v1/sessions", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: "{}",
  });
}

describe("deployment origin verification", () => {
  it("accepts Render's HTTPS origin behind its internal HTTP proxy", () => {
    vi.stubEnv("APP_ORIGIN", undefined);
    vi.stubEnv("RENDER_EXTERNAL_URL", "https://studio.onrender.com");
    expect(() =>
      checkOrigin(write("https://studio.onrender.com")),
    ).not.toThrow();
    expect(() => checkOrigin(write("https://other.example"))).toThrow(
      "请从本站发起操作。",
    );
  });

  it("uses an explicit custom domain instead of the default Render domain", () => {
    vi.stubEnv("APP_ORIGIN", "https://studio.example");
    vi.stubEnv("RENDER_EXTERNAL_URL", "https://studio.onrender.com");
    expect(() => checkOrigin(write("https://studio.example"))).not.toThrow();
    expect(() => checkOrigin(write("https://studio.onrender.com"))).toThrow();
  });
});
