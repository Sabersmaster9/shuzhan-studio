import { describe, it, expect } from "vitest";
import { createPractice } from "../../src/domain/practice";
import { publicReport } from "../../src/domain/report";
import { assessHealth } from "../../src/domain/health";
import { standard } from "../fixtures";

describe("first week schedule", () => {
  for (const goal of ["lose", "maintain", "gain"] as const)
    for (const exercise of [
      "rarely",
      "sometimes",
      "regularly",
      "often",
    ] as const)
      it(`${goal} / ${exercise}: session totals, time caps and recovery`, () => {
        const a = { ...standard, goal, exercise };
        const plan = createPractice(a, null);
        expect(plan.sessions.reduce((n, s) => n + s.minutes, 0)).toBe(
          { rarely: 30, sometimes: 60, regularly: 90, often: 120 }[exercise],
        );
        expect(plan.sessions[0].title).toBe(
          { lose: "坐姿交替抬膝", maintain: "坐姿转体", gain: "椅子坐站" }[
            goal
          ],
        );
        for (const limit of [10, 20, 30] as const) {
          const limited = createPractice(a, limit);
          expect(limited.sessions.map((s) => s.day)).toEqual(
            plan.sessions.map((s) => s.day),
          );
          limited.sessions.forEach((s, i) => {
            expect(s.day).toBeLessThanOrEqual(7);
            if (i)
              expect(s.day - limited.sessions[i - 1].day).toBeGreaterThan(1);
            expect(s.minutes).toBe(Math.min(limit, plan.sessions[i].minutes));
            expect(s.blocks.reduce((n, b) => n + b.minutes, 0)).toBe(s.minutes);
            expect(s.blocks.every((b) => b.minutes > 0)).toBe(true);
          });
        }
      });
  it("shows exactly one exercise in preview and never serializes progress", () => {
    const now = new Date("2026-12-25T00:00:00Z");
    const plan = createPractice(standard, 10);
    const dto = publicReport(
      "x",
      standard,
      assessHealth(standard, now),
      now.toISOString(),
      { active: false, expiresAt: null },
      undefined,
      plan,
      [{ day: 1, version: 12, completedAt: now.toISOString() }],
    );
    expect(dto.summary.firstPractice).toEqual({
      title: "坐姿交替抬膝",
      minutes: 10,
      cue: plan.sessions[0].blocks[1].cue,
    });
    expect(JSON.stringify(dto)).not.toMatch(
      /details|rationale|blocks|checkins|completedAt|sessions|week-v1|坐姿转体/,
    );
  });
});
