import { z } from "zod";
import { fields, profileFields } from "./assessment";
import {
  courseSchema,
  questions,
  arrangeCourse,
  clockLabel,
  type CourseDraft,
} from "./course";

const rating = z.number().int().min(0).max(10).nullable();
export const integratedSchema = courseSchema.extend({
  length: z.enum(["5", "10", "15"]),
  ready: z.literal("ok"),
  priority: z.enum(["release", "move", "recover"]),
  tension: z.tuple([rating, rating, rating, rating]),
  impact: z.enum(["none", "some", "often", "unknown"]),
  body: z
    .object({
      age: fields.age.nullable(),
      heightCm: fields.heightCm.nullable(),
      weightKg: fields.weightKg.nullable(),
      waistCm: fields.waistCm,
    })
    .strict(),
  sleepHours: profileFields.sleepHours,
  training: z
    .object({
      moderateMinutes: fields.moderateMinutes,
      vigorousMinutes: fields.vigorousMinutes,
      strengthDays: fields.strengthDays,
    })
    .strict()
    .refine(
      (t) => (t.moderateMinutes ?? 0) + (t.vigorousMinutes ?? 0) <= 10080,
      "两种活动时间加起来超过了一周。",
    ),
});
export const completeIntegrated = integratedSchema.refine(
  (a) =>
    a.daily === null ||
    a.longest === null ||
    (a.longest <= a.daily && (a.longest > 0 || a.daily === 0)),
  { path: ["longest"], message: "请核对最长连续坐时和总坐时。" },
);
export type Portrait = z.infer<typeof integratedSchema>;
export type IntegratedDraft = Omit<CourseDraft, "answers" | "schemaVersion"> & {
  schemaVersion: 5;
  answers: Partial<Portrait>;
};
export type Question = Omit<(typeof questions)[number], "field"> & {
  field: keyof Portrait;
};
export const moments = ["上班时", "工作过半", "下班时", "睡前"];
export const areas = {
  shoulders: "肩颈",
  lower: "臀腿和脚踝",
  back: "腰背",
  hands: "手和前臂",
  all: "全身",
};
export const priorities = {
  release: "放松最紧的部位",
  move: "少坐一阵，多动一动",
  recover: "忙累时缓一缓",
};
export const integratedQuestions: Question[] = [
  ...questions.slice(0, 2),
  {
    field: "ready",
    name: "练习前确认",
    title: "今天适合做轻运动吗？",
    hint: "这套课面向成年人。如果正在疼痛、受伤、头晕，或医生建议限制运动，先暂停。",
    art: "shoes",
    options: [
      ["ok", "已满 18 岁，目前没有上述情况"],
      ["stop", "有不适、未满 18 岁，或不确定"],
    ],
  },
  ...questions.slice(2, 5),
  {
    field: "tension",
    name: "一天的体感",
    title: "上一个工作日，紧绷感怎么变？",
    hint: "回想刚才选的部位。0 表示很放松，10 表示非常紧绷。记不清的时段可以留空。",
    art: "open",
    options: [],
  },
  {
    field: "impact",
    name: "对工作的影响",
    title: "最近 5 个工作日，有几天受了影响？",
    hint: "比如紧绷得很难专心，或不得不停下手里的事。单纯想换个姿势不算。",
    art: "office",
    options: [
      ["none", "一天也没有"],
      ["some", "1 或 2 天"],
      ["often", "3 到 5 天"],
      ["unknown", "记不清，或最近没上满 5 天班"],
    ],
  },
  {
    field: "body",
    name: "身体测量",
    title: "最近量过身高、体重或腰围吗？",
    hint: "只填知道的，方便对照身体指标。腰围量最下缘肋骨和髋骨上缘的中点，正常呼气后读数。孕期请跳过这一页。",
    art: "waist",
    options: [],
  },
  {
    field: "sleepHours",
    name: "睡眠",
    title: "过去 7 天，平均每天睡多久？",
    hint: "算上白天小睡，扣掉躺着没睡着的时间。可以填半小时，例如 6.5。",
    art: "sleep",
    options: [],
  },
  {
    field: "training",
    name: "一周活动量",
    title: "过去 7 天，你动了多少？",
    hint: "上班路上快走也算。同一段有氧时间只记一次。没有就填 0，记不清可以留空。",
    art: "bike",
    options: [],
  },
  ...questions.slice(5, 9),
  {
    field: "priority",
    name: "本周目标",
    title: "这周，最想先做到哪一件事？",
    hint: "它会改变第二节课的重点，练完五天后再回头看。",
    art: "goal",
    options: Object.entries(priorities),
  },
  questions[9],
  {
    ...questions[10],
    options: [
      ["5", "5 分钟"],
      ["10", "10 分钟"],
      ["15", "15 分钟"],
    ],
  },
];

export const integratedVersion = "studio-workday-v3";
export type TrendPoint = {
  source?: "body";
  date: string;
  weight: number | null;
  waist: number | null;
  longest: number | null;
  sleep: number | null;
  tension: number | null;
};
export function trendPoint(
  a: Portrait,
  date: string,
  area: Portrait["area"],
): TrendPoint {
  return {
    date,
    weight: a.body.weightKg,
    waist: a.body.waistCm,
    longest: a.longest,
    sleep: a.sleepHours,
    tension: a.area === area ? a.tension[2] : null,
  };
}
const goals = { release: "重点再练", move: "活动双腿", recover: "轻松换姿" };
export function analyze(a: Portrait) {
  const { heightCm: h, weightKg: w, waistCm: waist } = a.body;
  const bmi = h && w ? w / (h / 100) ** 2 : null;
  const ratio = waist && h && bmi !== null && bmi < 35 ? waist / h : null;
  const { moderateMinutes: m, vigorousMinutes: v, strengthDays } = a.training;
  const aerobic = m === null || v === null ? null : m + 2 * v;
  const known = a.tension.filter((n): n is number => n !== null);
  const peak = known.length ? Math.max(...known) : null;
  const top = moments.filter((_, i) => a.tension[i] === peak);
  const area = areas[a.area];
  const headline =
    known.length < 2
      ? "先从" + area + "开始活动"
      : peak === 0
        ? "记录时，" + area + "都很放松"
        : top.length === known.length
          ? area + "的紧绷感变化不大"
          : top.length === 1
            ? top[0] + "，" + area + "最紧"
            : area + "有几个时段比较紧";
  const timing = [
    "上班前先把工位调舒服，坐稳后再练。",
    "把第一节课放在前半段工作里，给午前留一点余地。",
    "试试在后半程留个空档，趁收工前活动一下。",
    "下班后找个安静的地方，放慢节奏练一节。",
  ];
  const when =
    peak && top.length === 1 && known.length > 1
      ? timing[a.tension.indexOf(peak)]
      : "挑一段能从容练完的空档，留意练前和练后的差别。";
  const shortSleep = a.sleepHours !== null && a.sleepHours < 7;
  const slowReasons = [
    ...(shortSleep ? ["近一周平均睡眠不足 7 小时"] : []),
    ...(a.habit === "new" ? ["过去四周很少专门运动"] : []),
    ...(a.impact === "often" ? ["紧绷多次影响工作"] : []),
    ...(a.priority === "recover" ? ["想先缓解疲劳"] : []),
  ];
  const active = a.pace === "easy" || slowReasons.length ? 35 : 45;
  const seated = a.place === "chair" || a.omit.includes("stand");
  const longBout = (a.longest ?? 0) >= 60 || a.breaks === "rare";
  const legsFirst = longBout || (aerobic !== null && aerobic < 150);
  const change = seated
    ? "课里安排了坐姿脚踝练习。它能活动小腿，仍然算坐着的时间。"
    : a.place === "walk"
      ? "课里留出一段慢走。接水时也可以多走一小段。"
      : "课里会安排扶椅站立练习，坐回去前先站稳。";
  const context = longBout
    ? a.longest !== null && a.longest >= 60
      ? "上个工作日连续坐了 " + clockLabel(a.longest) + "。"
      : "平时常超过一小时才起身。"
    : legsFirst
      ? "这一周的有氧活动还有补充空间。"
      : "沿用你平时的工作间歇。";
  const sittingPattern = longBout
    ? aerobic !== null && aerobic >= 150
      ? "这周的有氧量已达到建议下限，但工作时仍会一坐很久。先试着把最长的那一段拆开。"
      : aerobic !== null
        ? "这周有氧活动偏少，工作时又容易连坐。先把长坐拆开，再给快走单独留时间。"
        : "先找出坐得最久的那段工作，试着在中间换一次姿势。"
    : aerobic !== null && aerobic < 150
      ? "先保留日常活动间歇，再挑一天给快走留些时间。"
      : a.sleepHours !== null && a.sleepHours < 7
        ? "这周先给睡眠留点时间。把练习放在白天，不用挤占晚上的休息。"
        : "先按平时的节奏练一周，记录下班时的体感。";
  const experiment = seated
    ? "暂时不方便起身，可以换个坐姿，放松手和肩。"
    : a.barrier === "meetings"
      ? "下一次不用看屏幕的通话，试着站着接。"
      : a.barrier === "focus"
        ? "在日历里给自己留一个离座的空档。"
        : a.barrier === "privacy"
          ? "去接水时，选一条稍远的路线。"
          : "接水或拿资料时，给自己留点走动的时间。";
  const review = {
    release: "同一部位，下班时的紧绷感有没有变？",
    move: "选工作量相近的一天，最长一次坐了多久？",
    recover: "再看一周的睡眠和下班时的体感，哪天练完更轻松？",
  }[a.priority];
  return {
    body: a.body,
    bmi,
    ratio,
    training: a.training,
    aerobic,
    strengthDays,
    sleep: a.sleepHours,
    area,
    sittingPattern,
    experiment,
    tension: a.tension,
    impact: a.impact,
    headline,
    when,
    slowReasons,
    active,
    priority: a.priority,
    goal: priorities[a.priority],
    second: goals[a.priority],
    legsFirst,
    context,
    change,
    review,
    requested: a.pace,
  };
}
export type Insights = ReturnType<typeof analyze>;
export function buildIntegrated(input: Portrait) {
  const a = completeIntegrated.parse(input);
  const insights = analyze(a);
  const plan = arrangeCourse(a, insights);
  return {
    ...plan,
    version: integratedVersion,
    summary: { ...plan.summary, insights },
  };
}
export const demoPortrait: Portrait = {
  area: "shoulders",
  station: "laptop",
  daily: 495,
  longest: 155,
  breaks: "rare",
  barrier: "meetings",
  habit: "sometimes",
  pace: "steady",
  length: "10",
  place: "walk",
  omit: [],
  priority: "release",
  ready: "ok",
  tension: [2, 4, 7, 3],
  impact: "some",
  body: { age: 32, heightCm: 165, weightKg: 62.5, waistCm: 78 },
  sleepHours: 6.5,
  training: { moderateMinutes: 80, vigorousMinutes: 10, strengthDays: 1 },
};
