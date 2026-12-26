import { describe, it, expect } from "vitest";
import {
  integratedQuestions,
  completeIntegrated,
  buildIntegrated,
  demoPortrait,
  analyze,
  trendPoint,
  type Portrait,
} from "../../src/domain/integrated";
import { existsSync } from "node:fs";
describe("integrated assessment", () => {
  it("covers every field with an illustrated question and rejects incompatible data", () => {
    expect(integratedQuestions.map((q) => q.field).sort()).toEqual(
      Object.keys(demoPortrait).sort(),
    );
    expect(
      integratedQuestions.every((q) =>
        existsSync("public/quiz/" + q.art + ".webp"),
      ),
    ).toBe(true);
    for (const overrides of [
      { length: "12" },
      { ready: "stop" },
      { tension: [0, 1, 2, 11] },
      { daily: 10, longest: 0 },
      { daily: 90, longest: 120 },
      { body: { ...demoPortrait.body, age: 17 } },
      {
        training: {
          moderateMinutes: 9999,
          vigorousMinutes: 300,
          strengthDays: 5,
        },
      },
    ])
      expect(
        completeIntegrated.safeParse({ ...demoPortrait, ...overrides }).success,
      ).toBe(false);
  });
  it("distinguishes zero and missing, and compares the same area only", () => {
    const a = analyze({
      ...demoPortrait,
      body: { age: null, heightCm: null, weightKg: null, waistCm: null },
      tension: [null, 0, null, null],
      training: { moderateMinutes: null, vigorousMinutes: 10, strengthDays: 0 },
    });
    expect(a).toMatchObject({
      bmi: null,
      ratio: null,
      aerobic: null,
      strengthDays: 0,
    });
    expect(a.headline).not.toContain("最紧");
    expect(trendPoint(demoPortrait, "", "back").tension).toBeNull();
    expect(
      analyze({
        ...demoPortrait,
        body: { ...demoPortrait.body, weightKg: 110 },
      }).ratio,
    ).toBeNull();
    expect(analyze(demoPortrait)).toMatchObject({
      aerobic: 100,
      active: 35,
      headline: "下班时，肩颈最紧",
    });
  });
  it("uses behavior and recovery to adapt the plan independently of body size", () => {
    const base = {
      ...demoPortrait,
      sleepHours: 7.5,
      breaks: "often" as const,
      longest: 25,
      training: { moderateMinutes: 150, vigorousMinutes: 0, strengthDays: 2 },
    };
    const plan = buildIntegrated(base);
    expect(plan.summary.active).toBe(45);
    expect(buildIntegrated({ ...base, impact: "often" }).summary.active).toBe(
      35,
    );
    expect(
      buildIntegrated({ ...base, body: { ...base.body, weightKg: 90 } }).days,
    ).toEqual(plan.days);
    expect(buildIntegrated({ ...base, longest: 180 }).days[2]).not.toEqual(
      plan.days[2],
    );
    expect(buildIntegrated({ ...base, priority: "move" }).days[1]).not.toEqual(
      plan.days[1],
    );
  });
  it("honors restrictions across all session lengths and goals", () => {
    for (const length of ["5", "10", "15"] as const)
      for (const priority of ["move", "recover", "release"] as const)
        for (const area of [
          "shoulders",
          "lower",
          "hands",
          "back",
          "all",
        ] as const)
          for (const place of ["chair", "walk", "stand"] as const)
            for (const omit of [
              [],
              ["lift", "neck", "turn", "stand"],
              ["neck", "lift"],
            ] as Portrait["omit"][]) {
              const plan = buildIntegrated({
                ...demoPortrait,
                length,
                area,
                place,
                omit,
                priority,
                habit: "new",
              });
              const seated = place === "chair" || omit.includes("stand");
              for (const d of plan.days) {
                expect(d.steps).toHaveLength(+length);
                expect(d.quick?.length).toBe(length === "5" ? undefined : 5);
                expect(d.quiet?.length).toBe(seated ? undefined : +length);
                for (const seq of [d.steps, d.quick, d.quiet]) {
                  if (!seq) continue;
                  const blocked = [
                    "rise",
                    ...omit,
                    ...(omit.includes("lift") ? ["march"] : []),
                    ...(seated || seq === d.quiet
                      ? ["walk", "calf"]
                      : place === "stand"
                        ? ["walk"]
                        : []),
                  ];
                  expect(seq[0]).toBe("reset");
                  expect(seq.at(-1)).toBe("rest");
                  expect(
                    seq.some(
                      (m, i) => !m || blocked.includes(m) || seq[i - 1] === m,
                    ),
                    JSON.stringify({
                      area,
                      place,
                      length,
                      priority,
                      omit,
                      seq,
                    }),
                  ).toBe(false);
                }
              }
            }
  });
});
