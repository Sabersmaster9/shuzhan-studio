import { expect, it, describe } from "vitest";
import { assessHealth } from "../../src/domain/health";
import { trajectory } from "../../src/domain/trajectory";
import { summarizeProfile } from "../../src/domain/profile";
import { answerSchema, progress } from "../../src/domain/assessment";
import { publicReport } from "../../src/domain/report";
import { standard } from "../fixtures";
const now = new Date("2026-01-01T23:58:00Z");
describe("first-order response", () => {
  it.each([-240, 240])(
    "matches the half-response and two-year limit at %i",
    (change) => {
      const r = trajectory(80, 80 + Math.sign(change) * 20, change, now);
      expect(r.curve[13]).toEqual({
        date: "2027-01-01",
        weightKg: 80 + change / 48,
      });
      expect(r.curve[26]).toEqual({
        date: "2028-01-01",
        weightKg: 80 + change / 32,
      });
      expect(r.estimatedDays).toBeNull();
    },
  );
  it("matches independent inverse and sensitivity", () => {
    const r = assessHealth(standard, now);
    expect(r.estimatedDays).toBe(Math.ceil(-365 * Math.log2(1 - 120 / 293)));
    expect(r.comparison?.estimatedDays).toBeNull();
    expect(r.comparison?.curve.at(-1)?.weightKg).toBeCloseTo(
      70 - 146.5 / 32,
      3,
    );
    expect(r.pace!.firstKg).toBeGreaterThan(r.pace!.lastKg);
  });
  it("includes a crossing exactly on day 730", () => {
    expect(trajectory(80, 72.5, -240, now).estimatedDays).toBe(730);
    expect(trajectory(80, 72.4, -240, now).estimatedDays).toBeNull();
  });
  it("does not reinterpret an archived v2 report", () => {
    const old = publicReport(
      "archive",
      standard,
      { ...assessHealth(standard, now), estimatedDays: 150 },
      now.toISOString(),
      { active: true, expiresAt: null },
      "mifflin-dynamic-demo-v2",
    );
    if (old.access !== "full") throw Error();
    expect(old.details.estimatedDays).toBe(150);
    expect(old.details.modelNote).toContain("逐日");
    expect(old.details).not.toHaveProperty("comparison");
  });
});
describe("extended assessment", () => {
  it("distinguishes an omitted field, a skip and a measured zero", () => {
    expect(progress(standard, 2).nextStep).toBe("waist");
    expect(progress({ ...standard, waistCm: null }, 2).nextStep).toBe(
      "moderate",
    );
    expect(summarizeProfile({ ...standard, waistCm: null })).toBeUndefined();
    expect(
      summarizeProfile({ ...standard, moderateMinutes: 0, vigorousMinutes: 0 })
        ?.items[1].value,
    ).toBe("0 分钟");
    expect(
      summarizeProfile({
        ...standard,
        moderateMinutes: 30,
        vigorousMinutes: null,
      })?.items[1].value,
    ).toBe("记录不全");
  });
  it("compares raw ratios and excludes a BMI of 35 or above", () => {
    const note = (waistCm: number, weightKg = 70) =>
      summarizeProfile({ ...standard, heightCm: 160, weightKg, waistCm })!
        .items[0].note;
    expect(note(80)).toContain("偏高");
    expect(note(96)).toContain("较高");
    expect(note(96, 90)).toContain("仅展示比值");
  });
  it("keeps calculations out of the free response and avoids double counting", () => {
    const a = {
      ...standard,
      waistCm: 84,
      sleepHours: 6.5,
      moderateMinutes: 110,
      vigorousMinutes: 20,
    };
    const r = assessHealth(a, now);
    expect(r.profile!.items[1].value).toBe("150 分钟");
    expect(r.maintenanceKcal).toBe(1953);
    expect(
      JSON.stringify(
        publicReport("x", a, r, now.toISOString(), {
          active: false,
          expiresAt: null,
        }),
      ),
    ).not.toMatch(/profile|habits-v1|comparison|firstKg|waistCm|sleepHours/);
  });
  it.each([
    { sittingHours: 17, sleepHours: 7.1 },
    { moderateMinutes: 10080, vigorousMinutes: 1 },
    { waistCm: 52.12 },
    { strengthDays: 8 },
    { moderateMinutes: -1 },
    { vigorousMinutes: 2.2 },
    { sleepHours: "7" },
  ])("rejects %o", (extra) => {
    expect(answerSchema.safeParse({ ...standard, ...extra }).success).toBe(
      false,
    );
  });
});
