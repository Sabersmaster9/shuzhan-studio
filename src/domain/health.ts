import { answerSchema, type Answers } from "./assessment";

export const ALGORITHM_VERSION = "mifflin-dynamic-demo-v2";
export const MODEL_NOTE =
  "逐日更新体重对应能量需求的简化情景估算，不是 NIH 完整模型；未模拟身体组成、代谢适应或水分变化，不能替代医疗或营养专业建议。";
export const LEGACY_MODEL_NOTE =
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
  const start = new Date(`${now.toISOString().slice(0, 10)}T00:00:00.000Z`);
  const maintaining = difference === 0;
  // Daily Euler integration: intake stays fixed while estimated expenditure changes
  // by 10 * activityFactor kcal for each kg relative to the initial weight.
  // Keep unrounded weights internally; stop at target crossing, never force a
  // target that the trajectory cannot reach within the bounded horizon.
  const dailyWeights = [a.weightKg];
  let estimatedDays: number | null = maintaining ? 0 : null;
  if (!maintaining && Math.sign(energyDelta) === Math.sign(difference)) {
    for (let d = 1; d <= 730; d++) {
      const previous = dailyWeights[d - 1];
      const expenditure =
        maintenanceKcal + 10 * activityFactor * (previous - a.weightKg);
      const next = previous + (suggestedKcal - expenditure) / 7700;
      dailyWeights.push(next);
      if (Math.sign(difference) * (next - a.targetKg) >= 0) {
        estimatedDays = d;
        dailyWeights[d] = a.targetKg; // Target crossed within this final day.
        break;
      }
    }
  }
  const canProject = estimatedDays !== null;
  const targetDate =
    estimatedDays === null
      ? null
      : new Date(start.getTime() + estimatedDays * day)
          .toISOString()
          .slice(0, 10);
  const sampleCount =
    estimatedDays === null
      ? 0
      : maintaining
        ? 1
        : Math.min(12, estimatedDays) + 1;
  const curve =
    estimatedDays === null
      ? []
      : Array.from({ length: sampleCount }, (_, i) => {
          const fraction = sampleCount === 1 ? 0 : i / (sampleCount - 1);
          const elapsedDays = Math.round(estimatedDays * fraction);
          return {
            date: new Date(start.getTime() + elapsedDays * day)
              .toISOString()
              .slice(0, 10),
            weightKg: round(dailyWeights[elapsedDays], 2),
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
        ? "假设每日摄入与活动水平不变，随体重逐日更新能量需求；仍采用 7700 kcal/kg 的简化换算。图中没有加入随机波动，实际变化会有个体差异。"
        : "在固定摄入与活动水平的假设下，本模型无法在两年内到达目标，因此不生成目标日期或曲线。可咨询专业人士重新评估目标。",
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
