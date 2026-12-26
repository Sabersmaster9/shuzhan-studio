import { describe, it, expect } from "vitest";
import { edition, initialCatalog, trialCards } from "../../src/domain/studio";
import { metrics, record, percentiles } from "../../src/server/metrics";
describe("studio operations", () => {
  it("guards release content and omits unpublished courses", () => {
    expect(edition.parse(initialCatalog)).toEqual(initialCatalog);
    const catalog = structuredClone(initialCatalog);
    catalog.trials[0].live = false;
    expect(trialCards(catalog)).toHaveLength(2);
    expect(
      edition.safeParse({
        ...catalog,
        trials: catalog.trials.map((t) => ({ ...t, live: false })),
      }).success,
    ).toBe(false);
    catalog.trials[1].steps[0] = "turn";
    expect(edition.safeParse(catalog).success).toBe(false);
  });
  it("reports nearest rank and omits raw URLs, query text and identifiers", () => {
    expect(percentiles([])).toEqual({ p50: 0, p95: 0, p99: 0 });
    expect(percentiles(Array.from({ length: 100 }, (_, i) => 100 - i))).toEqual(
      { p50: 50, p95: 95, p99: 99 },
    );
    record(
      new Request(
        "https://example.org/api/v1/assessments/example-id/result?q=private",
      ),
      200,
      35,
      "request",
    );
    const summary = metrics();
    expect(summary.routes.some((r) => r.route === "GET result")).toBe(true);
    expect(JSON.stringify(summary)).not.toMatch(/private|example-id/);
  });
});
