import {
  fields,
  steps,
  type DraftAnswers,
  type StepDefinition,
} from "./assessment";

export function stepFeedback(
  step: StepDefinition,
  value: unknown,
  answers: DraftAnswers,
) {
  if (!fields[step.field].safeParse(value).success) return null;
  const label = step.options?.find((option) => option.value === value)?.label;
  switch (step.key) {
    case "goal":
      return value === "gain"
        ? "力量不等于体重增加。接下来可以设定适合自己的体重目标。"
        : value === "maintain"
          ? "状态和习惯同样重要，后面也可以选择温和调整体重。"
          : "先记录起点，再设定温和的体重目标。";
    case "sex":
      return `已选择${label}。这只用于基础代谢公式，不代表性别认同。`;
    case "age":
      return `已填写 ${value} 岁，年龄将用于能量需求估算。`;
    case "height":
      return `已填写 ${value} cm，结合体重后可计算 BMI。`;
    case "weight":
      return `已填写 ${value} kg。这是本次测评的起点，不是对身体的评价。`;
    case "target": {
      if (answers.weightKg === undefined)
        return `目标为 ${value} kg，提交时会和当前体重一起校验。`;
      const delta = Number(value) - answers.weightKg;
      if (answers.goal === "lose" && delta > 0)
        return "你选择了轻盈一点，目标不能高于当前体重；也可以返回第一步调整方向。";
      if (
        delta < 0 &&
        answers.heightCm !== undefined &&
        Number(value) / (answers.heightCm / 100) ** 2 < 18.5
      )
        return "这个目标低于本演示支持的 BMI 下限，请提高目标体重；如有特殊需求，请咨询专业人士。";
      if (delta === 0)
        return "目标与当前相同，将按维持体重估算；运动仍可围绕力量与状态展开。";
      if (answers.goal === "gain" && delta < 0)
        return "你希望更有力量，同时降低体重，可以继续。热量按减重情景估算，体重曲线不能代表肌肉或力量变化。";
      if (answers.goal === "maintain")
        return `保持好状态也可以调整体重。这里将按${delta < 0 ? "减轻" : "增加"} ${Math.abs(delta).toFixed(1)} kg 的情景估算，你可以继续。`;
      return `目标是${delta < 0 ? "减轻" : "增加"} ${Math.abs(delta).toFixed(1)} kg。日期只是条件成立时的估算，不是进度承诺。`;
    }
    case "exercise":
      return `${label}。起步建议会参考这个习惯，不会重复计入活动消耗。`;
    case "waist":
      return "将结合身高计算腰高比。它无法直接测出体脂率。";
    case "moderate":
      return "快走和骑行也算在内，下一题单独记录高强度活动。";
    case "vigorous":
      return "按每分钟高强度约折合 2 分钟中等强度计算周总量。";
    case "strength":
      return "力量训练看天数，和有氧活动分钟分开统计。";
    case "sitting":
      return "这项用于安排日常活动间歇，不会重复计入热量。";
    case "sleep":
      return "报告将按你的年龄段对照睡眠时长参考。";
    case "activity":
      return `${label}。这一项会和身体参数一起估算日常能量需求。`;
  }
}

export function answerFeedback(
  stepKey: string,
  value: unknown,
  answers: DraftAnswers,
) {
  const step = steps.find((item) => item.key === stepKey);
  return step ? stepFeedback(step, value, answers) : null;
}
