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
export const profileFields = {
  waistCm: measurement(35, 220).nullable(),
  moderateMinutes: z.number().int().min(0).max(10080).nullable(),
  vigorousMinutes: z.number().int().min(0).max(10080).nullable(),
  strengthDays: z.number().int().min(0).max(7).nullable(),
  sittingHours: measurement(0, 24).nullable(),
  sleepHours: measurement(0, 24).nullable(),
};
export const profileSchema = z.object(profileFields).strict();
const coreFields = {
  goal: goalSchema,
  sex: sexSchema,
  age: z.number().int().min(18).max(80),
  heightCm: measurement(120, 230),
  weightKg: measurement(35, 250),
  targetKg: measurement(35, 250),
  exercise: exerciseSchema,
  activity: activitySchema,
};
export const fields = { ...coreFields, ...profileFields };
export const answerSchema = z
  .object(coreFields)
  .extend(profileSchema.partial().shape)
  .strict()
  .superRefine((a, ctx) => {
    if ((a.sittingHours ?? 0) + (a.sleepHours ?? 0) > 24)
      ctx.addIssue({
        code: "custom",
        path: ["sleepHours"],
        message: "每天的清醒坐姿时间与睡眠之和不能超过 24 小时。",
      });
    if ((a.moderateMinutes ?? 0) + (a.vigorousMinutes ?? 0) > 10080)
      ctx.addIssue({
        code: "custom",
        path: ["vigorousMinutes"],
        message: "两种强度的活动时间之和不能超过一周。",
      });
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
  "waist",
  "moderate",
  "vigorous",
  "strength",
  "sitting",
  "sleep",
] as const;
export type StepKey = (typeof stepKeys)[number];
export type StepDefinition = {
  key: StepKey;
  field: Field;
  eyebrow: string;
  title: string;
  description: string;
  optional?: boolean;
  integer?: boolean;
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
    eyebrow: "全天活动概况",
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
export const extendedSteps: StepDefinition[] = [
  ...steps,
  {
    key: "waist",
    field: "waistCm",
    eyebrow: "身体围度",
    title: "你的腰围是多少？",
    description:
      "找到最下侧肋骨和髋骨上缘，在两者中点水平绕一圈，自然呼气后读数。没有软尺可以跳过。",
    unit: "cm",
    min: 35,
    max: 220,
    placeholder: "例如 82",
    optional: true,
  },
  {
    key: "moderate",
    field: "moderateMinutes",
    eyebrow: "过去 7 天 · 有氧活动",
    title: "中等强度活动有多久？",
    description:
      "算上快走、平路骑行等能说话但难唱歌的活动。只填过去 7 天的总分钟数，没有请填 0。",
    unit: "分钟",
    min: 0,
    max: 10080,
    placeholder: "例如 90",
    optional: true,
    integer: true,
  },
  {
    key: "vigorous",
    field: "vigorousMinutes",
    eyebrow: "过去 7 天 · 有氧活动",
    title: "高强度活动有多久？",
    description:
      "例如跑步、快速游泳，费力到说几个字就要换气。不要重复计算上一题的时间，没有请填 0。",
    unit: "分钟",
    min: 0,
    max: 10080,
    placeholder: "例如 20",
    optional: true,
    integer: true,
  },
  {
    key: "strength",
    field: "strengthDays",
    eyebrow: "过去 7 天 · 肌肉训练",
    title: "有几天做了力量训练？",
    description:
      "回想涉及主要肌群的抗阻训练，如深蹲、俯卧撑或哑铃练习。同一天练多次只计一天。",
    unit: "天",
    min: 0,
    max: 7,
    placeholder: "例如 2",
    optional: true,
    integer: true,
  },
  {
    key: "sitting",
    field: "sittingHours",
    eyebrow: "日常节奏 · 清醒时",
    title: "每天大约坐多久？",
    description:
      "回想过去一周，合计办公、上课、乘车和看屏幕等坐着的时间，填写日均小时数，不含睡眠。",
    unit: "小时",
    min: 0,
    max: 24,
    placeholder: "例如 8.5",
    optional: true,
  },
  {
    key: "sleep",
    field: "sleepHours",
    eyebrow: "日常节奏 · 休息",
    title: "每天大约睡多久？",
    description:
      "过去一周每 24 小时平均实际睡了多久？包括午睡，不含醒着躺在床上的时间。",
    unit: "小时",
    min: 0,
    max: 24,
    placeholder: "例如 7.5",
    optional: true,
  },
];
export const stepsFor = (version = 1) =>
  version === 2 ? extendedSteps : steps;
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
export function progress(answers: DraftAnswers, version = 1) {
  const steps = stepsFor(version);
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
  const step = extendedSteps.find((s) => s.field === field)!;
  if (value === null) return "已跳过";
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
  schemaVersion?: number;
  sessionMinutes?: TimeLimit;
  id: string;
  status: "draft" | "submitted";
  version: number;
  answers: DraftAnswers;
  completedSteps: StepKey[];
  nextStep: string;
  updatedAt: string;
};
