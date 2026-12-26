import { existsSync } from "node:fs";
import { describe, it, expect } from "vitest";
import {
  moves,
  buildCourse,
  completeCourse,
  publicCourse,
  sampleAnswers,
  questions,
  type Answers,
} from "../../src/domain/course";
import { calendar } from "../../src/domain/calendar";
describe("office courses", () => {
  it("has local artwork for every question and motion", () => {
    for (const { art } of [...questions, ...Object.values(moves)])
      expect(existsSync("public/quiz/" + art + ".webp"), art).toBe(true);
  });
  it("accepts minute precision and explicit uncertainty, but not contradictory answers", () => {
    expect(questions.map((q) => q.field).sort()).toEqual(
      Object.keys(sampleAnswers).sort(),
    );
    for (const longest of [null, 0, 125, 190, 320, 495])
      expect(
        completeCourse.safeParse({ ...sampleAnswers, longest }).success,
      ).toBe(true);
    for (const longest of [-1, 1.5, 496, 1441, "120", undefined])
      expect(
        completeCourse.safeParse({ ...sampleAnswers, longest }).success,
      ).toBe(false);
    expect(
      completeCourse.safeParse({ ...sampleAnswers, omit: ["turn", "turn"] })
        .success,
    ).toBe(false);
  });
  it("honors duration, space and exclusions across each version of every lesson", () => {
    for (const length of ["10", "12", "15"] as const)
      for (const place of ["chair", "stand", "walk"] as const)
        for (const area of [
          "shoulders",
          "back",
          "lower",
          "hands",
          "all",
        ] as const)
          for (const omit of [
            [],
            ["turn", "neck", "stand", "lift"],
            ["neck", "lift"],
          ] as Answers["omit"][]) {
            const plan = buildCourse({
              ...sampleAnswers,
              area,
              omit,
              place,
              length,
              habit: "new",
            });
            expect(plan.days).toHaveLength(5);
            const seated = place === "chair" || omit.includes("stand");
            for (const d of plan.days) {
              expect(d.steps).toHaveLength(+length);
              expect(d.quick?.length).toBe(length === "10" ? undefined : 10);
              expect(d.quiet?.length).toBe(seated ? undefined : +length);
              for (const seq of [d.steps, d.quick, d.quiet]) {
                if (!seq) continue;
                const banned = [
                  "rise",
                  ...(seated || seq === d.quiet
                    ? ["calf", "walk"]
                    : place === "stand"
                      ? ["walk"]
                      : []),
                  ...omit,
                  ...(omit.includes("lift") ? ["march"] : []),
                ];
                expect(
                  seq.some(
                    (m, i) => !m || banned.includes(m) || seq[i - 1] === m,
                  ),
                ).toBe(false);
              }
            }
          }
  });
  it("only sends a single base lesson in preview and exports actual durations", () => {
    const plan = buildCourse(sampleAnswers);
    const result = publicCourse(
      "demo",
      plan,
      { active: false, expiresAt: null },
      "",
      [],
    );
    expect(result).not.toHaveProperty("details");
    expect(Object.keys(result.summary.first).sort()).toEqual([
      "day",
      "steps",
      "title",
    ]);
    const ics = calendar(
      plan.days.map((d) => ({ ...d, minutes: d.steps.length })),
      "2026-12-24",
      "10:00",
      new Date(),
    );
    expect(ics.match(/DURATION:PT12M/g)).toHaveLength(5);
  });
});
