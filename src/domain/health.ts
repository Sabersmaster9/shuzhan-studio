import { answerSchema, type Answers } from "./assessment";

export const ALGORITHM_VERSION = "mifflin-demo-v1";
export const MODEL_NOTE =
  "基于静态能量收支的演示估算，不能预测个人实际变化，也不能替代医疗或营养专业建议。";
export type HealthReport = {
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
const day = 86_400_000;
export function bmiCategory(bmi: number): HealthReport["bmiCategory"] {
  return bmi < 18.5
    ? "underweight"
    : bmi < 25
      ? "normal"
      : bmi < 30
        ? "overweight"
        : "obese";
}
export function assessHealth(input: unknown, now: Date): HealthReport {
  const a: Answers = answerSchema.parse(input);
  if (!Number.isFinite(now.getTime()))
    throw new Error("Invalid calculation date");
  const bmi = a.weightKg / (a.heightCm / 100) ** 2;
  const bmr =
    10 * a.weightKg +
    6.25 * a.heightCm -
    5 * a.age +
    (a.sex === "male" ? 5 : -161);
  const maintenanceKcal = round(
    bmr *
      { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 }[
        a.activity
      ],
  );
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
  const start = new Date(`${now.toISOString().slice(0, 10)}T00:00:00.000Z`);
  const maintaining = difference === 0;
  const candidateDays = maintaining
    ? 0
    : Math.ceil((Math.abs(difference) * 7700) / Math.abs(energyDelta));
  const canProject =
    maintaining ||
    (Math.sign(energyDelta) === Math.sign(difference) &&
      candidateDays <= 730 &&
      candidateDays > 0);
  const estimatedDays = canProject ? candidateDays : null;
  const targetDate =
    estimatedDays === null
      ? null
      : new Date(start.getTime() + estimatedDays * day)
          .toISOString()
          .slice(0, 10);
  const curve =
    estimatedDays === null
      ? []
      : Array.from({ length: maintaining ? 1 : 13 }, (_, i) => {
          const fraction = maintaining ? 0 : i / 12;
          return {
            date: new Date(
              start.getTime() + Math.round(estimatedDays * fraction) * day,
            )
              .toISOString()
              .slice(0, 10),
            weightKg: round(a.weightKg + difference * fraction, 1),
          };
        });
  return {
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
      : canProject
        ? "按固定摄入差值与 7700 kcal/kg 的简化假设估算，实际变化并非线性。"
        : "在本模型的摄入下限和两年预测范围内，无法给出适用日期。建议调整目标并咨询专业人士。",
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
