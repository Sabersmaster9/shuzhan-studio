import { z } from "zod";

export const goalSchema = z.enum(["lose", "maintain", "gain"]);
export const sexSchema = z.enum(["female", "male"]);
export const exerciseSchema = z.enum([
  "rarely",
  "sometimes",
  "regularly",
  "often",
]);
export const activitySchema = z.enum([
  "sedentary",
  "light",
  "moderate",
  "active",
]);
const measurement = (min: number, max: number) =>
  z.number().min(min).max(max).multipleOf(0.1);
export const fields = {
  goal: goalSchema,
  sex: sexSchema,
  age: z.number().int().min(18).max(80),
  heightCm: measurement(120, 230),
  weightKg: measurement(35, 250),
  targetKg: measurement(35, 250),
  exercise: exerciseSchema,
  activity: activitySchema,
};
export const answerSchema = z
  .object(fields)
  .strict()
  .superRefine((a, ctx) => {
    const issue = (message: string) =>
      ctx.addIssue({ code: "custom", path: ["targetKg"], message });
    if (a.goal === "lose" && a.targetKg > a.weightKg)
      issue("减重目标应不高于当前体重。");
    if (
      a.targetKg < a.weightKg &&
      a.targetKg / (a.heightCm / 100) ** 2 < 18.5
    ) {
      issue("此减重目标低于本演示模型的 BMI 下限 18.5，请调整目标。");
    }
  });
export type Answers = z.infer<typeof answerSchema>;
export type DraftAnswers = Partial<Answers>;
export type Field = keyof Answers;
export const stepKeys = [
  "goal",
  "sex",
  "age",
  "height",
  "weight",
  "target",
  "exercise",
  "activity",
] as const;
export type StepKey = (typeof stepKeys)[number];
export type StepDefinition = {
  key: StepKey;
  field: Field;
  eyebrow: string;
  title: string;
  description: string;
  unit?: string;
  placeholder?: string;
  min?: number;
  max?: number;
  options?: {
    value: string;
    label: string;
    description: string;
    icon: string;
  }[];
};
export const steps: StepDefinition[] = [
  {
    key: "goal",
    field: "goal",
    eyebrow: "从你的期待开始",
    title: "你最想改变什么？",
    description: "目标决定练习重点。下一步还可以单独设定体重。",
    options: [
      {
        value: "lose",
        label: "轻盈一点",
        description: "温和减重，建立日常运动习惯",
        icon: "leaf",
      },
      {
        value: "maintain",
        label: "保持好状态",
        description: "关注日常状态，也可以温和调整体重",
        icon: "sun",
      },
      {
        value: "gain",
        label: "更有力量",
        description: "建立力量与运动习惯，不必以增重为目标",
        icon: "spark",
      },
    ],
  },
  {
    key: "sex",
    field: "sex",
    eyebrow: "认识你的身体",
    title: "选择计算所需的生理参数",
    description:
      "基础代谢公式使用这项参数估算热量，仅用于计算，不代表性别认同。",
    options: [
      {
        value: "female",
        label: "女性参数",
        description: "使用公式中的女性系数",
        icon: "person",
      },
      {
        value: "male",
        label: "男性参数",
        description: "使用公式中的男性系数",
        icon: "person",
      },
    ],
  },
  {
    key: "age",
    field: "age",
    eyebrow: "认识你的身体",
    title: "你今年多少岁？",
    description: "年龄帮助我们估算基础代谢。本演示支持 18–80 岁的成年人。",
    unit: "岁",
    placeholder: "例如 28",
    min: 18,
    max: 80,
  },
  {
    key: "height",
    field: "heightCm",
    eyebrow: "认识你的身体",
    title: "你的身高是多少？",
    description: "我们会结合身高和体重计算 BMI，作为了解现状的一个参考。",
    unit: "cm",
    placeholder: "例如 165",
    min: 120,
    max: 230,
  },
  {
    key: "weight",
    field: "weightKg",
    eyebrow: "记录此刻的你",
    title: "你目前的体重是多少？",
    description: "一个起点，而非评价。可以填写到小数点后一位。",
    unit: "kg",
    placeholder: "例如 65.5",
    min: 35,
    max: 250,
  },
  {
    key: "target",
    field: "targetKg",
    eyebrow: "给改变一个方向",
    title: "你期待的目标体重是？",
    description:
      "填写你希望达到的体重，也可以与当前相同。力量和状态的改善不只体现在体重上。",
    unit: "kg",
    placeholder: "例如 60",
    min: 35,
    max: 250,
  },
  {
    key: "exercise",
    field: "exercise",
    eyebrow: "找到适合的节奏",
    title: "你通常每周运动几次？",
    description:
      "回想最近 4 周，算上专门安排的快走、普拉提或力量训练。按平均每周次数选择。",
    options: [
      {
        value: "rarely",
        label: "还没有固定习惯",
        description: "每周少于 1 次",
        icon: "leaf",
      },
      {
        value: "sometimes",
        label: "偶尔动一动",
        description: "每周 1–2 次",
        icon: "sun",
      },
      {
        value: "regularly",
        label: "有自己的节奏",
        description: "每周 3–4 次",
        icon: "spark",
      },
      {
        value: "often",
        label: "运动是日常",
        description: "每周 5 次及以上",
        icon: "heart",
      },
    ],
  },
  {
    key: "activity",
    field: "activity",
    eyebrow: "最后一个小问题",
    title: "你的日常活动量如何？",
    description:
      "把工作、通勤和锻炼合在一起看。即使每周有几次运动，大部分时间坐着也可以选轻度活动。",
    options: [
      {
        value: "sedentary",
        label: "大多坐着",
        description: "办公或学习为主，走动和运动较少",
        icon: "person",
      },
      {
        value: "light",
        label: "轻度活动",
        description: "有一些步行或轻量运动",
        icon: "leaf",
      },
      {
        value: "moderate",
        label: "中等活动",
        description: "每天走动较多，或规律中等强度运动",
        icon: "sun",
      },
      {
        value: "active",
        label: "活动较多",
        description: "体力工作，或频繁进行较高强度运动",
        icon: "spark",
      },
    ],
  },
];
export const versionSchema = z.number().int().min(0).max(2_147_483_646);
export const submitSchema = z
  .object({ expectedVersion: versionSchema })
  .strict();
export const paymentSchema = z
  .object({
    eventId: z.uuid(),
    assessmentId: z.uuid(),
    planCode: z.literal("studio_30d"),
  })
  .strict();
export function stepSchema(step: StepDefinition) {
  return z
    .object({
      expectedVersion: versionSchema,
      data: z.object({ [step.field]: fields[step.field] }).strict(),
    })
    .strict();
}
export function progress(answers: DraftAnswers) {
  const completedSteps = steps
    .filter((s) => fields[s.field].safeParse(answers[s.field]).success)
    .map((s) => s.key);
  return {
    completedSteps,
    nextStep:
      steps.find((s) => !completedSteps.includes(s.key))?.key ?? "review",
  };
}
export function answerLabel(field: Field, value: unknown): string {
  const step = steps.find((s) => s.field === field)!;
  return (
    step.options?.find((o) => o.value === value)?.label ??
    `${value ?? "未填写"}${value == null ? "" : ` ${step.unit ?? ""}`}`
  );
}

export const timeSchema = z.union([
  z.literal(10),
  z.literal(20),
  z.literal(30),
]);
export type TimeLimit = z.infer<typeof timeSchema>;
export const preferenceSchema = z
  .object({
    expectedVersion: versionSchema,
    data: z.object({ sessionMinutes: timeSchema.nullable() }).strict(),
  })
  .strict();
export const checkSchema = z
  .object({ expectedVersion: versionSchema, completed: z.boolean() })
  .strict();

export type AssessmentDTO = {
  sessionMinutes?: TimeLimit;
  id: string;
  status: "draft" | "submitted";
  version: number;
  answers: DraftAnswers;
  completedSteps: StepKey[];
  nextStep: string;
  updatedAt: string;
};
