import type { Practice, CheckIn } from "./practice";
import { type Answers } from "./assessment";
import {
  ALGORITHM_VERSION,
  MODEL_NOTE,
  V2_MODEL_NOTE,
  LEGACY_MODEL_NOTE,
  type HealthReport,
} from "./health";

export const PLAN = {
  code: "studio_30d",
  name: "30 天舒展完整报告",
  priceCny: 29,
  durationDays: 30,
} as const;
export const benefits = [
  "每日能量与摄入量估算",
  "目标趋势与日期（模型可估算时）",
  "适合当前习惯的轻运动建议",
];
export type SubscriptionDTO = { active: boolean; expiresAt: string | null };
export function hasAccess(
  subscription: {
    status: string;
    currentPeriodStart: Date;
    currentPeriodEnd: Date;
  } | null,
  now: Date,
) {
  return (
    subscription?.status === "active" &&
    subscription.currentPeriodStart <= now &&
    subscription.currentPeriodEnd > now
  );
}
export function publicReport(
  id: string,
  a: Answers,
  r: HealthReport,
  computedAt: string,
  subscription: SubscriptionDTO,
  algorithmVersion = ALGORITHM_VERSION,
  practice?: Practice,
  checkins: CheckIn[] = [],
) {
  const base = {
    assessmentId: id,
    computedAt,
    summary: {
      bmi: r.bmi,
      bmiCategory: r.bmiCategory,
      goal: a.goal,
      weightKg: a.weightKg,
      targetKg: a.targetKg,
      exercise: a.exercise,
      ...(practice
        ? {
            firstPractice: {
              title: practice.sessions[0].title,
              minutes: practice.sessions[0].minutes,
              cue: practice.sessions[0].blocks[1].cue,
            },
          }
        : {}),
    },
    subscription,
    benefits: practice
      ? [
          ...(r.profile ? ["围度、睡眠与活动量解读"] : []),
          "7 天练习表、分段指引与打卡",
          ...benefits.slice(0, 2),
        ]
      : benefits,
  };
  if (!subscription.active)
    return { ...base, access: "preview" as const, locked: true as const };
  return {
    ...base,
    access: "full" as const,
    locked: false as const,
    details: {
      ...(algorithmVersion === ALGORITHM_VERSION
        ? { pace: r.pace, comparison: r.comparison, profile: r.profile }
        : {}),
      bmr: r.bmr,
      maintenanceKcal: r.maintenanceKcal,
      suggestedKcal: r.suggestedKcal,
      estimatedDays: r.estimatedDays,
      targetDate: r.targetDate,
      curve: r.curve,
      projectionStatus: r.projectionStatus,
      projectionNote: r.projectionNote,
      weeklyMinutes: r.weeklyMinutes,
      ...(practice ? { practice, checkins, activity: a.activity } : {}),
      advice: r.advice,
      algorithmVersion,
      modelNote:
        algorithmVersion === "mifflin-demo-v1"
          ? LEGACY_MODEL_NOTE
          : algorithmVersion === "mifflin-dynamic-demo-v2"
            ? V2_MODEL_NOTE
            : MODEL_NOTE,
    },
  };
}
export type ReportDTO = ReturnType<typeof publicReport>;
