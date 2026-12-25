import { describe, expect, it } from "vitest";
import {
  answerSchema,
  fields,
  progress,
  steps,
  stepSchema,
} from "../../src/domain/assessment";
import { assessHealth, bmiCategory } from "../../src/domain/health";
import { hasAccess, publicReport } from "../../src/domain/report";
import { standard } from "../fixtures";
import { answerFeedback } from "../../src/domain/feedback";

const now = new Date("2026-12-21T15:00:00Z");
describe("deterministic health estimates", () => {
  it("matches independent arithmetic: BMR 1420.25; maintenance 1953; deficit 293", () => {
    const r = assessHealth(standard, now);
    expect(r).toMatchObject({
      bmi: 25.71,
      bmiCategory: "overweight",
      bmr: 1420,
      maintenanceKcal: 1953,
      suggestedKcal: 1660,
      estimatedDays: 278,
      targetDate: "2027-09-25",
      projectionStatus: "projected",
    });
    expect(r.curve).toHaveLength(27);
    expect(r.curve[0]).toEqual({ date: "2026-12-21", weightKg: 70 });
    expect(r.curve.at(-1)).toEqual({ date: "2027-09-25", weightKg: 65 });
    // Solving 1 - 120/293 = 2^(-d/365) gives a crossing between day 277 and 278.
    expect(r.curve[1]).toEqual({ date: "2027-01-01", weightKg: 69.748 });
  });
  it("supports male coefficient and a gain goal", () => {
    const r = assessHealth(
      {
        ...standard,
        goal: "gain",
        sex: "male",
        targetKg: 75,
        activity: "sedentary",
      },
      now,
    );
    expect(r.bmr).toBe(1586);
    expect(r.maintenanceKcal).toBe(1904);
    expect(r.suggestedKcal).toBe(2190);
    expect(r.estimatedDays).toBe(287);
    expect(r.curve.at(-1)?.weightKg).toBe(75);
  });
  it.each(["lose", "gain", "maintain"])(
    "handles zero change for %s without division by zero",
    (goal) => {
      const r = assessHealth({ ...standard, goal, targetKg: 70 }, now);
      expect(r.estimatedDays).toBe(0);
      expect(r.targetDate).toBe("2026-12-21");
      expect(r.projectionStatus).toBe("maintaining");
      expect(r.curve).toHaveLength(1);
    },
  );
  it("uses the applied calorie floor when a deficit cannot be supported", () => {
    const r = assessHealth(
      {
        ...standard,
        age: 80,
        heightCm: 120,
        weightKg: 40,
        targetKg: 38,
        activity: "sedentary",
      },
      now,
    );
    expect(r.suggestedKcal).toBe(1200);
    expect(r.targetDate).toBeNull();
    expect(r.curve).toEqual([]);
  });
  it("bounds the time horizon instead of promising a far-future date", () => {
    const r = assessHealth(
      { ...standard, goal: "gain", weightKg: 40, targetKg: 250 },
      now,
    );
    expect(r.estimatedDays).toBeNull();
    expect(r.projectionStatus).toBe("unavailable");
  });
  it("does not count exercise frequency twice as activity energy", () => {
    expect(assessHealth(standard, now).maintenanceKcal).toBe(
      assessHealth({ ...standard, exercise: "often" }, now).maintenanceKcal,
    );
  });
  it("slows as expenditure changes, rather than linearly interpolating the goal", () => {
    const r = assessHealth(standard, now);
    // These two intervals both span 10 days.
    const early = r.curve[1].weightKg - r.curve[2].weightKg;
    const late = r.curve[24].weightKg - r.curve[25].weightKg;
    expect(early).toBeGreaterThan(late);
    expect(r.curve[13].weightKg).toBeLessThan(67.5);
    for (let i = 1; i < r.curve.length; i++) {
      expect(r.curve[i].weightKg).toBeLessThan(r.curve[i - 1].weightKg);
      expect(r.curve[i].date > r.curve[i - 1].date).toBe(true);
    }
  });
  it("does not force an unreachable target onto the end of a curve", () => {
    const r = assessHealth(
      {
        ...standard,
        goal: "gain",
        sex: "male",
        age: 80,
        heightCm: 120,
        weightKg: 35,
        targetKg: 200,
        activity: "sedentary",
      },
      now,
    );
    expect(r.projectionStatus).toBe("unavailable");
    expect(r.targetDate).toBeNull();
    expect(r.curve.at(-1)?.weightKg).toBeLessThan(200);
    expect(r.curve.at(-1)?.date).toBe("2028-12-20");
  });
  it("samples a short projection without duplicate dates or overshooting the target", () => {
    const r = assessHealth({ ...standard, targetKg: 69.9 }, now);
    expect(r.estimatedDays).toBe(5);
    expect(r.curve).toHaveLength(6);
    expect(new Set(r.curve.map((p) => p.date)).size).toBe(6);
    expect(r.curve.at(-1)?.weightKg).toBe(69.9);
  });
  it.each([
    [18.49999, "underweight"],
    [18.5, "normal"],
    [24.99999, "normal"],
    [25, "overweight"],
    [29.99999, "overweight"],
    [30, "obese"],
  ])("classifies unrounded BMI %s as %s", (value, category) =>
    expect(bmiCategory(Number(value))).toBe(category),
  );
  it("rejects an invalid calculation clock", () =>
    expect(() => assessHealth(standard, new Date("bad"))).toThrow());
});
describe("validation is strict at model and step boundaries", () => {
  it.each(["gain", "maintain"] as const)(
    "allows %s with a lower target and calculates a deficit",
    (goal) => {
      const answers = answerSchema.parse({ ...standard, goal, targetKg: 65 });
      const result = assessHealth(answers, now);
      expect(result.suggestedKcal).toBe(1660);
      expect(result.suggestedKcal).toBeLessThan(result.maintenanceKcal);
      expect(result.curve.at(-1)?.weightKg).toBe(65);
      expect(result.estimatedDays).toBe(278);
      expect(answerFeedback("target", 65, answers)).toContain("可以继续");
    },
  );
  it.each(["gain", "maintain"] as const)(
    "allows %s with a higher target and calculates a surplus",
    (goal) => {
      const answers = answerSchema.parse({ ...standard, goal, targetKg: 75 });
      const result = assessHealth(answers, now);
      expect(result.suggestedKcal).toBeGreaterThan(result.maintenanceKcal);
      expect(result.curve.at(-1)?.weightKg).toBe(75);
    },
  );
  it("keeps feedback from promising continuation for an unsupported BMI target", () => {
    expect(
      answerFeedback("target", 45, { ...standard, goal: "gain" }),
    ).toContain("BMI 下限");
    expect(answerFeedback("age", "30", standard)).toBeNull();
    expect(answerFeedback("target", 75, standard)).toContain("不能高于");
  });
  for (const [field, invalid] of Object.entries({
    age: [17, 81, 22.5, null, "30", true, {}, Infinity, NaN],
    heightCm: [0, -1, 119.9, 230.1, 165.55, "165", null, NaN],
    weightKg: [0, -1, 34.9, 250.1, 60.55, "70", Infinity],
    targetKg: [0, 34.9, 250.1, "65", {}, null],
  })) {
    it.each(invalid)(`rejects invalid ${field} %s`, (value) =>
      expect(() =>
        assessHealth({ ...standard, [field]: value }, now),
      ).toThrow(),
    );
  }
  it.each([
    "age",
    "heightCm",
    "weightKg",
    "targetKg",
    "goal",
    "sex",
    "exercise",
    "activity",
  ])("rejects missing %s", (field) => {
    const a = { ...standard } as Record<string, unknown>;
    delete a[field];
    expect(answerSchema.safeParse(a).success).toBe(false);
  });
  it("accepts exact scalar support boundaries", () => {
    for (const value of [18, 80])
      expect(fields.age.safeParse(value).success).toBe(true);
    for (const value of [120, 230])
      expect(fields.heightCm.safeParse(value).success).toBe(true);
    for (const field of [fields.weightKg, fields.targetKg])
      for (const value of [35, 250])
        expect(field.safeParse(value).success).toBe(true);
  });
  it.each([
    { goal: "lose", targetKg: 75 },
    { targetKg: 45 },
    { sex: "admin" },
    { activity: "unknown" },
    { exercise: "unknown" },
    { subscription_status: "active" },
  ])("rejects inconsistent or unknown input %j", (patch) =>
    expect(answerSchema.safeParse({ ...standard, ...patch }).success).toBe(
      false,
    ),
  );
  it("rejects unknown or other-step fields and invalid versions", () => {
    const schema = stepSchema(steps[2]);
    expect(
      schema.safeParse({ expectedVersion: 0, data: { age: 30, weightKg: 70 } })
        .success,
    ).toBe(false);
    expect(
      schema.safeParse({ expectedVersion: -1, data: { age: 30 } }).success,
    ).toBe(false);
  });
  it("derives progress from fields, with holes preserved", () => {
    expect(progress({ age: 30, weightKg: 70 })).toEqual({
      completedSteps: ["age", "weight"],
      nextStep: "goal",
    });
    expect(progress(standard).nextStep).toBe("review");
    expect(progress({}).completedSteps).toEqual([]);
  });
});
describe("report entitlement", () => {
  it("uses explicit free-field allowlist", () => {
    const r = publicReport(
      "example",
      standard,
      assessHealth(standard, now),
      now.toISOString(),
      { active: false, expiresAt: null },
    );
    expect(Object.keys(r).sort()).toEqual(
      [
        "access",
        "assessmentId",
        "benefits",
        "computedAt",
        "locked",
        "subscription",
        "summary",
      ].sort(),
    );
    expect(JSON.stringify(r)).not.toMatch(
      /suggestedKcal|targetDate|curve|bmr|advice/,
    );
  });
  it("includes protected information for active members", () =>
    expect(
      publicReport(
        "example",
        standard,
        assessHealth(standard, now),
        now.toISOString(),
        { active: true, expiresAt: null },
      ),
    ).toHaveProperty("details.curve"));
  it("preserves the explanation of stored v1 results after the algorithm upgrade", () => {
    const r = publicReport(
      "old",
      standard,
      assessHealth(standard, now),
      now.toISOString(),
      { active: true, expiresAt: null },
      "mifflin-demo-v1",
    );
    if (r.access !== "full") throw new Error("Expected full report");
    expect(r.details.algorithmVersion).toBe("mifflin-demo-v1");
    expect(r.details.modelNote).toContain("静态");
  });
  it("checks inactive, expired, and future periods", () => {
    const sub = {
      status: "active",
      currentPeriodStart: new Date("2026-12-01"),
      currentPeriodEnd: new Date("2026-12-22"),
    };
    expect(hasAccess(sub, now)).toBe(true);
    expect(hasAccess(null, now)).toBe(false);
    expect(hasAccess({ ...sub, status: "inactive" }, now)).toBe(false);
    expect(hasAccess({ ...sub, currentPeriodEnd: now }, now)).toBe(false);
    expect(
      hasAccess({ ...sub, currentPeriodStart: new Date("2026-12-22") }, now),
    ).toBe(false);
  });
});
