import { trajectory, type Trajectory } from "./trajectory";
import { summarizeProfile } from "./profile";
import { answerSchema, type Answers } from "./assessment";

export const ALGORITHM_VERSION = "hall-response-demo-v3";
export const MODEL_NOTE =
  "用 Hall 等研究中超重成年人的群体经验值近似长期变化。对其他人群、短期和大幅变化尤其不确定。没有模拟水分、身体组成或个人代谢适应，不能作为饮食处方。";
export const V2_MODEL_NOTE =
  "逐日更新体重对应能量需求的简化情景估算，不是 NIH 完整模型；未模拟身体组成、代谢适应或水分变化，不能替代医疗或营养专业建议。";
export const LEGACY_MODEL_NOTE =
  "基于静态能量收支的演示估算，不能预测个人实际变化，也不能替代医疗或营养专业建议。";
export type HealthReport = {
  profile?: ReturnType<typeof summarizeProfile>;
  pace?: Trajectory["pace"];
  comparison?: Trajectory;
  bmi: number;
  bmiCategory: "underweight" | "normal" | "overweight" | "obese";
  bmr: number;
  maintenanceKcal: number;
  suggestedKcal: number;
  estimatedDays: number | null;
  targetDate: string | null;
  projectionStatus: "maintaining" | "projected" | "unavailable";
  projectionNote: string;
  curve: { date: string; weightKg: number }[];
  weeklyMinutes: number;
  advice: string[];
};
const round = (n: number, digits = 0) => Number(n.toFixed(digits));

export function bmiCategory(bmi: number): HealthReport["bmiCategory"] {
  return bmi < 18.5
    ? "underweight"
    : bmi < 25
      ? "normal"
      : bmi < 30
        ? "overweight"
        : "obese";
}
export const activityFactors = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
};
export function assessHealth(input: unknown, now: Date): HealthReport {
  const a: Answers = answerSchema.parse(input);
  if (!Number.isFinite(now.getTime()))
    throw new Error("Invalid calculation date");
  const bmi = a.weightKg / (a.heightCm / 100) ** 2;
  const activityFactor = activityFactors[a.activity];
  const bmr =
    10 * a.weightKg +
    6.25 * a.heightCm -
    5 * a.age +
    (a.sex === "male" ? 5 : -161);
  const maintenanceKcal = round(bmr * activityFactor);
  const difference = a.targetKg - a.weightKg;
  const adjustment =
    difference === 0
      ? 0
      : Math.sign(difference) * Math.min(400, maintenanceKcal * 0.15);
  const suggestedKcal =
    difference < 0
      ? Math.max(
          a.sex === "female" ? 1200 : 1500,
          round(maintenanceKcal + adjustment),
        )
      : round(maintenanceKcal + adjustment);
  const energyDelta = suggestedKcal - maintenanceKcal;

  const { curve, targetDate, estimatedDays, pace } = trajectory(
    a.weightKg,
    a.targetKg,
    energyDelta,
    now,
  );
  const profile = summarizeProfile(a);
  const comparison =
    curve.length > 1
      ? trajectory(a.weightKg, a.targetKg, energyDelta / 2, now)
      : undefined;
  const maintaining = difference === 0;
  const canProject = estimatedDays !== null;
  return {
    pace,
    ...(comparison ? { comparison } : {}),
    ...(profile ? { profile } : {}),
    bmi: round(bmi, 2),
    bmiCategory: bmiCategory(bmi),
    bmr: round(bmr),
    maintenanceKcal,
    suggestedKcal,
    estimatedDays,
    targetDate,
    curve,
    projectionStatus: maintaining
      ? "maintaining"
      : canProject
        ? "projected"
        : "unavailable",
    projectionNote: maintaining
      ? "你选择了维持体重，重点可以放在习惯和身体感受上。"
      : !curve.length
        ? "演示摄入下限与目标方向冲突，无法推演此情景。请咨询专业人士。"
        : canProject
          ? "固定摄入变化下，模型中的变化速度逐渐放慢。曲线表示长期趋势，日常称重可能上下波动。"
          : "按当前假设，两年内无法达到设定体重。图中保留两年内的趋势，不给出达标日期。",
    weeklyMinutes: { rarely: 30, sometimes: 60, regularly: 90, often: 120 }[
      a.exercise
    ],
    advice: [
      a.exercise === "rarely"
        ? "从每次 10 分钟的舒缓活动开始，每周尝试 3 次，允许自己慢慢适应。"
        : "沿用已有的运动习惯，在状态允许时加入轻柔的普拉提或活动度练习。",
      "练习时优先关注呼吸、动作舒适度与恢复；如出现疼痛、眩晕或不适，请停止并寻求专业意见。",
      "用规律作息、均衡饮食与日常走动支持长期习惯，无需追逐每天的体重波动。",
    ],
  };
}
