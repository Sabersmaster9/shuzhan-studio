import { describe, it, expect } from "vitest";
import {
  deskSchema,
  buildDesk,
  routineSteps,
  deskResult,
  prompts,
  moves,
  type DeskAnswers,
} from "../../src/domain/desk";
import { calendar, workdays } from "../../src/domain/calendar";
const sample: DeskAnswers = {
  focus: "upper",
  bout: "long",
  space: "roam",
  window: "two",
  cue: "meeting",
};
const plan = buildDesk(sample);
describe("workday rules", () => {
  it("keeps the UI vocabulary aligned with input validation", () => {
    for (const q of prompts)
      expect(q.options.map(([v]) => v)).toEqual(
        deskSchema.shape[q.field].options,
      );
  });
  it("checks all 216 combinations for duration, environment, fallback, anchors and preview", () => {
    let n = 0;
    const fields = deskSchema.shape;
    for (const focus of fields.focus.options)
      for (const bout of fields.bout.options)
        for (const space of fields.space.options)
          for (const window of fields.window.options)
            for (const cue of fields.cue.options) {
              n++;
              const p = buildDesk({ focus, bout, space, window, cue });
              const length = { one: 2, two: 4, three: 6 }[window];
              expect(p.days.map((d) => d.day)).toEqual([1, 2, 3, 4, 5]);
              expect(new Set(p.days.map((d) => d.anchor)).size).toEqual(5);
              expect(p.summary.first).toEqual(p.days[0]);
              for (const d of p.days) {
                expect(d.steps.every((m) => moves[m].cue.length > 0)).toBe(
                  true,
                );
                expect(d.steps.length).toBe(length);
                expect(d.steps.includes("walk")).toBe(space === "roam");
                expect(routineSteps(d, "quiet")).not.toContain("walk");
                expect(routineSteps(d, "quick")).toHaveLength(2);
              }
              const preview = deskResult(
                "sample",
                p,
                { active: false, expiresAt: null },
                "",
                [],
              );
              expect(JSON.stringify(preview)).not.toMatch(
                /"days"|"checkins"|"details"|weightKg|bmi/,
              );
            }
    expect(n).toEqual(216);
  });
  it("provides a different setup check for each focus", () => {
    expect(
      new Set(
        deskSchema.shape.focus.options.map(
          (focus) => buildDesk({ ...sample, focus }).summary.tip,
        ),
      ).size,
    ).toEqual(3);
  });
  it("one-minute seated plans make no unavailable upsell", () => {
    const p = buildDesk({ ...sample, space: "chair", window: "one" });
    expect(
      deskResult(
        "",
        p,
        { active: false, expiresAt: null },
        "",
        [],
      ).benefits.join(""),
    ).not.toMatch(/缩到|切换座位/);
  });
  it("rolls weekends across the new year", () =>
    expect(workdays("2026-12-26")).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
    ]));
  it("exports five private local reminders without user data", () => {
    const file = calendar(
      plan.days,
      "2026-12-25",
      "09:05",
      new Date("2026-12-24T23:50:30Z"),
    );
    expect(file.match(/BEGIN:VEVENT/g)).toHaveLength(5);
    expect(file.match(/DURATION:PT2M/g)).toHaveLength(5);
    expect(file).toContain("DTSTART:20261228T090500\r\n");
    expect(file).not.toMatch(/肩背|开胸|座位|工位|https:/);
    expect(file.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
  it("rejects invalid dates and times", () => {
    expect(workdays("2026-02-30")).toEqual([]);
    expect(() =>
      calendar(plan.days, "2026-01-01", "25:00", new Date()),
    ).toThrow();
  });
});
