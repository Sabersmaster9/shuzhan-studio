type Sample = {
  route: string;
  status: number;
  ms: number;
  at: string;
  requestId: string;
};
const host = globalThis as typeof globalThis & { studioSamples?: Sample[] };
const ring = (host.studioSamples ??= []);
function routeOf(req: Request) {
  const parts = new URL(req.url).pathname.split("/");
  const group = parts[3];
  const route =
    parts[1] === "pay"
      ? "pay"
      : group === "assessments"
        ? ["steps", "practice", "result", "submit"].includes(parts[5])
          ? parts[5]
          : "assessments"
        : ["account", "sessions", "me", "signals", "admin"].includes(group)
          ? group
          : "other";
  return req.method + " " + route;
}
export function record(
  req: Request,
  status: number,
  elapsed: number,
  requestId: string,
) {
  const s = {
    route: routeOf(req),
    status,
    ms: Math.round(elapsed * 10) / 10,
    at: new Date().toISOString(),
    requestId,
  };
  ring.push(s);
  if (ring.length > 2000) ring.shift();
  if (status >= 500 || elapsed >= 1000)
    console.warn(
      JSON.stringify({
        event: status >= 500 ? "http_error" : "slow_request",
        ...s,
      }),
    );
}
export function percentiles(samples: number[]) {
  const sorted = [...samples].sort((a, b) => a - b);
  const p = (v: number) => sorted[Math.ceil(sorted.length * v) - 1] ?? 0;
  return { p50: p(0.5), p95: p(0.95), p99: p(0.99) };
}
export function metrics() {
  const recent = ring.filter((s) => Date.parse(s.at) > Date.now() - 3600000);
  function stats(rows: Sample[]) {
    return {
      total: rows.length,
      errors: rows.filter((r) => r.status >= 500).length,
      slow: rows.filter((r) => r.ms >= 1000).length,
      ...percentiles(rows.map((r) => r.ms)),
    };
  }
  return {
    ...stats(recent),
    routes: [...new Set(recent.map((r) => r.route))]
      .map((route) => ({
        route,
        ...stats(recent.filter((r) => r.route === route)),
      }))
      .sort((a, b) => b.total - a.total),
    alerts: recent
      .filter((r) => r.status >= 500 || r.ms >= 1000)
      .slice(-20)
      .reverse(),
  };
}
