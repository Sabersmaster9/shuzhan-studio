import { assessHealth } from "@/domain/health";
import { createPractice } from "@/domain/practice";
import { publicReport } from "@/domain/report";
import type { Answers } from "@/domain/assessment";
import { Sample } from "@/features/results";

export const metadata = { title: "报告示例" };
export default function Page() {
  const answers: Answers = {
    goal: "lose",
    sex: "female",
    age: 30,
    heightCm: 165,
    weightKg: 70,
    targetKg: 65,
    exercise: "sometimes",
    activity: "light",
    waistCm: 84,
    moderateMinutes: 90,
    vigorousMinutes: 15,
    strengthDays: 1,
    sittingHours: 8.5,
    sleepHours: 6.5,
  };
  const date = new Date("2026-01-01T00:00:00Z");
  const report = assessHealth(answers, date);
  const plan = createPractice(answers, null);
  function example(active: boolean) {
    return publicReport(
      "sample",
      answers,
      report,
      date.toISOString(),
      { active, expiresAt: null },
      undefined,
      plan,
      plan.sessions.map(({ day }) => ({ day, version: 0, completedAt: null })),
    );
  }
  return <Sample preview={example(false)} full={example(true)} />;
}
