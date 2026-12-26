import type { Insights, TrendPoint } from "./integrated";
import { z } from "zod";
import { moves as deskMoves, type Routine, type DeskCheck } from "./desk";
import type { SubscriptionDTO } from "./report";

const time = z.number().int().min(0).max(1440).nullable();
export const courseSchema = z
  .object({
    area: z.enum(["shoulders", "lower", "back", "hands", "all"]),
    station: z.enum(["laptop", "monitor", "mobile", "mixed"]),
    daily: time,
    longest: time,
    breaks: z.enum(["rare", "few", "often", "unknown"]),
    barrier: z.enum(["meetings", "focus", "privacy", "tired", "none"]),
    place: z.enum(["chair", "stand", "walk"]),
    omit: z
      .array(z.enum(["turn", "neck", "stand", "lift"]))
      .max(4)
      .refine((arr) => new Set(arr).size === arr.length),
    habit: z.enum(["new", "sometimes", "weekly"]),
    pace: z.enum(["easy", "steady"]),
    length: z.enum(["10", "12", "15"]),
  })
  .strict();
export type Answers = z.infer<typeof courseSchema>;
export type Field = keyof Answers;
export type CourseDraft = {
  edition?: { version: number; prompts: { title: string; hint: string }[] };
  id: string;
  version: number;
  status: "draft" | "submitted";
  schemaVersion: 4;
  answers: Partial<Answers>;
};
export const completeCourse = courseSchema.refine(
  (a) => a.longest === null || a.daily === null || a.longest <= a.daily,
  {
    message: "连续坐的时间超过了全天总量，请核对这两个数字。",
    path: ["longest"],
  },
);
export const questions: {
  field: Field;
  name: string;
  title: string;
  hint: string;
  art: string;
  options: [string, string][];
}[] = [
  {
    field: "area",
    name: "练习重点",
    title: "下班时，哪里最想松一松？",
    hint: "如果好几个地方都累，先选最困扰你的。",
    art: "open",
    options: [
      ["shoulders", "肩膀和脖子"],
      ["back", "腰背"],
      ["lower", "臀腿和脚踝"],
      ["hands", "手指和前臂"],
      ["all", "想全身都活动一下"],
    ],
  },
  {
    field: "station",
    name: "工作方式",
    title: "最近一周，你用什么工作最多？",
    hint: "按用得最久的设备选。",
    art: "sitting",
    options: [
      ["laptop", "直接用笔记本电脑"],
      ["monitor", "大屏幕和独立键鼠"],
      ["mobile", "手机或平板"],
      ["mixed", "纸笔、设备和不同工位来回换"],
    ],
  },
  {
    field: "daily",
    name: "累计坐时",
    title: "上一个工作日，一共坐了多久？",
    hint: "从上班到下班，算上坐着开会和午休的时间，不算上下班路上。大概估一下就好。",
    art: "reset",
    options: [],
  },
  {
    field: "longest",
    name: "最长一次",
    title: "那天最长一次，连续坐了多久？",
    hint: "从坐下到下一次起身。比如上午 9 点坐下，11 点半才起来，就是 2 小时 30 分。",
    art: "water",
    options: [],
  },
  {
    field: "breaks",
    name: "走动频率",
    title: "最近一周，工作时多久能起来走走？",
    hint: "接水、取东西、走去找同事都算。",
    art: "walk",
    options: [
      ["rare", "往往超过一小时才起身"],
      ["few", "大约半小时到一小时一次"],
      ["often", "不到半小时就会走动"],
      ["unknown", "每天差别很大，说不准"],
    ],
  },
  {
    field: "barrier",
    name: "工作节奏",
    title: "想歇一会儿时，最常遇到什么情况？",
    hint: "回想上周的工作日，选最常见的一种。",
    art: "office",
    options: [
      ["meetings", "电话、会议或消息随时会来"],
      ["focus", "一忙起来，回过神才发现坐了很久"],
      ["privacy", "旁边都是人，伸展起来有点尴尬"],
      ["tired", "已经很累了，更想坐着歇会儿"],
      ["none", "没什么阻碍，累了就会歇一会儿"],
    ],
  },
  {
    field: "place",
    name: "活动空间",
    title: "平时在哪儿练最方便？",
    hint: "坐姿动作需要一把稳固、没有滚轮的椅子。",
    art: "calf",
    options: [
      ["chair", "坐在椅子上，尽量少占地方"],
      ["stand", "能在椅子旁站起来"],
      ["walk", "旁边还有一段路可以走"],
    ],
  },
  {
    field: "omit",
    name: "跳过的动作",
    title: "哪些动作你不想做？",
    hint: "可多选。课程会避开你选的动作。",
    art: "turn",
    options: [
      ["neck", "转头"],
      ["turn", "转动上身"],
      ["lift", "坐着抬膝"],
      ["stand", "站立、起坐和走动"],
    ],
  },
  {
    field: "habit",
    name: "近期活动",
    title: "过去四周，平均每周有几天运动？",
    hint: "按有意安排的运动来算，比如散步、骑车、跳舞或跟练。",
    art: "bike",
    options: [
      ["new", "不到 1 天"],
      ["sometimes", "每周 1–2 天"],
      ["weekly", "每周 3 天或更多"],
    ],
  },
  {
    field: "pace",
    name: "动作节奏",
    title: "练起来，你更喜欢哪种节奏？",
    hint: "每分钟换一个动作，留点时间调整姿势。",
    art: "neck",
    options: [
      ["easy", "慢慢来，动 35 秒、歇 25 秒"],
      ["steady", "连贯一点，动 45 秒、歇 15 秒"],
    ],
  },
  {
    field: "length",
    name: "单次时长",
    title: "这一节，想练多久？",
    hint: "都包括热身和收尾。临时有事，可以暂停再接着练。",
    art: "tea-f",
    options: [
      ["10", "10 分钟"],
      ["12", "12 分钟"],
      ["15", "15 分钟"],
    ],
  },
];
export function clockLabel(n: number | null) {
  if (n === null) return "没留意";
  const h = Math.floor(n / 60),
    m = n % 60;
  return [h ? h + " 小时" : "", m || !h ? m + " 分钟" : ""]
    .filter(Boolean)
    .join(" ");
}
export function label(
  q: (typeof questions)[number],
  value: Answers[Field] | undefined,
) {
  if (value === undefined) return "待填写";
  if (value === null || typeof value === "number") return clockLabel(value);
  if (Array.isArray(value))
    return (
      q.options
        .filter(([v]) => value.some((s) => s === v))
        .map(([, t]) => t)
        .join("、") || "没有"
    );
  return q.options.find(([k]) => k === value)?.[1];
}
export const moves = {
  ...deskMoves,
  neck: {
    title: "轻轻转头",
    art: "neck",
    cue: "坐直，肩膀放松。慢慢看向左边，停几秒再回到正中，换右边。",
  },
  hands: {
    title: "手指开合",
    art: "hands",
    cue: "放松手腕，慢慢张开手指，再轻轻收拢。做几次，手臂累了就放下。",
  },
  rise: {
    title: "椅子起坐",
    art: "rise",
    cue: "双脚踩稳，身体微微前倾，缓缓站起。站稳再慢慢坐下。椅子靠墙放，按需用手支撑。",
  },
  calf: {
    title: "扶椅提踵",
    art: "calf",
    cue: "双手扶稳椅背，脚跟慢慢抬离地面，再轻轻放下。做几次就好。",
  },
  rest: {
    title: "放松呼吸",
    art: "reset",
    cue: "坐稳，双手放松地搭在腿上。自然呼吸，呼气时轻轻放下肩膀。",
  },
};
export type Motion = keyof typeof moves;
const focus: Record<
  Answers["area"],
  { title: string; priority: Motion[]; note: string }
> = {
  shoulders: {
    title: "肩颈舒展",
    priority: ["open", "neck", "turn", "hands"],
    note: "打字时留意肩膀有没有耸起来。让手肘靠近身体，鼠标也往手边挪一点。",
  },
  lower: {
    title: "臀腿放松",
    priority: ["march", "ankle", "rise", "calf"],
    note: "坐回去时看一眼膝盖后面。椅面边缘和膝窝之间，留出两三厘米的空隙。",
  },
  back: {
    title: "腰背舒展",
    priority: ["turn", "open", "march", "rise"],
    note: "把经常看的东西放在正前方，椅背靠实腰部。别为了看副屏一直扭着身子。",
  },
  hands: {
    title: "手部放松",
    priority: ["hands", "open", "neck", "reset"],
    note: "打字时手腕尽量平直。看资料时松开鼠标，别一直悬着手腕。",
  },
  all: {
    title: "全身舒展",
    priority: ["open", "ankle", "march", "turn"],
    note: "先看看双脚能不能自然落地，再看看肩膀有没有为了够键盘而抬起。",
  },
};
const stations = {
  laptop: "长时间用笔记本，可以试试外接键鼠，再把屏幕垫高。",
  monitor: "屏幕正对自己，先试试离眼睛约一臂远。",
  mobile: "把手机或平板放上支架，减少一直低头的时间。",
  mixed: "换工位后，先把常用的东西放到伸手够得到的地方。",
};
const barriers = {
  meetings: "临时来电话就暂停。回来时，播放器会记得你练到了哪里。",
  focus: "如果忙起来会忘记时间，可以给自己留一段日历空档。",
  privacy: "旁边有人时，优先选坐姿练习，手脚都不用伸得太远。",
  tired: "累的时候先坐着练，做几次就停一停，剩下的时间用来休息。",
  none: "沿用你自己的休息习惯，想练的时候再打开。",
};
const habits = {
  new: "刚开始练，动作做小一点，宁可多歇一会儿。",
  sometimes: "这几节可以穿插在平时不运动的日子里。",
  weekly: "你已经有运动习惯。训练日也可以只做舒服的动作，留点体力。",
};
const breaks = {
  rare: "你常常坐上一个多小时才起身。下次去接水，可以顺路多走几步。",
  few: "平时半小时到一小时就会起来走走，可以保持这个习惯。",
  often: "你起身走动挺频繁。空下来时，再专门练练想放松的部位。",
  unknown: "每天节奏不同，先留意哪一段时间最容易坐着不动。",
};
export const effortSchema = z.enum(["light", "right", "hard"]);
export type Effort = z.infer<typeof effortSchema>;
export type Check = DeskCheck & { effort?: Effort };
export type Lesson = {
  day: number;
  title: string;
  steps: Motion[];
  quiet?: Motion[];
  quick?: Motion[];
};
export const courseVersion = "studio-workday-v2";
export function lessonSteps(day: Lesson, r: Routine) {
  return r === "regular" ? day.steps : (day[r] ?? day.steps);
}
export function seatedOnly(a: Pick<Answers, "place" | "omit">) {
  return a.place === "chair" || a.omit.includes("stand");
}
const themes: Motion[][] = [
  [],
  ["hands", "open", "neck", "reset"],
  ["ankle", "march", "walk", "calf"],
  ["turn", "open", "hands", "reset"],
  ["ankle", "open", "march", "hands"],
];
export function buildCourse(input: Answers) {
  return arrangeCourse(completeCourse.parse(input));
}
export function arrangeCourse(
  a: Omit<Answers, "length"> & { length: Answers["length"] | "5" },
  custom?: Insights,
) {
  const seated = seatedOnly(a),
    minutes = Number(a.length),
    target = focus[a.area];
  const avoid = new Set<Motion>();
  if (a.omit.includes("neck")) avoid.add("neck");
  if (a.omit.includes("turn")) avoid.add("turn");
  if (a.omit.includes("lift")) avoid.add("march");
  if (a.habit === "new") avoid.add("rise");
  if (a.place !== "walk") avoid.add("walk");
  const topics = [
    { name: target.title, lead: target.priority },
    { name: "肩背与双手", lead: themes[1] },
    { name: "双腿和脚踝", lead: themes[2] },
    { name: "上身舒展", lead: themes[3] },
    { name: "全身放松", lead: themes[4] },
  ];
  if (custom) {
    const { priority, legsFirst, second } = custom;
    const legs = topics[2],
      upper = topics[1];
    const repeat: Motion[] = [
      ...target.priority.slice(1, 2),
      target.priority[0],
      "hands",
      ...target.priority.slice(2),
      "open",
    ];
    topics[1] = {
      name: second,
      lead:
        priority === "release"
          ? repeat
          : priority === "move"
            ? ["march", "ankle", "open"]
            : ["ankle", "open", "hands"],
    };
    topics[2] = priority === "move" ? upper : legsFirst ? legs : upper;
    topics[3] =
      priority === "move"
        ? { name: "回到重点", lead: target.priority }
        : legsFirst
          ? upper
          : legs;
  }
  const days = topics.map(({ name, lead: theme }, i): Lesson => {
    function arrange(n: number, chair: boolean) {
      const allowed = (m: Motion) =>
        !avoid.has(m) && !(chair && ["rise", "walk", "calf"].includes(m));
      const base: Motion[] = [
        "open",
        "ankle",
        "hands",
        "turn",
        "neck",
        "march",
        "reset",
      ];
      // Keep standing work together so people don't have to get up and sit down between sets.
      const lead = theme.filter(
        (m) => allowed(m) && !["rise", "walk", "calf"].includes(m),
      );
      const start: Motion[] = [
        "reset",
        lead[0] === "ankle" ? "hands" : "ankle",
      ];
      const ending: Motion[] = [i % 2 ? "reset" : "hands", "rest"];
      const alternates = [...new Set([...target.priority, ...base])].filter(
        (m) => allowed(m) && !["rise", "walk", "calf"].includes(m),
      );
      const standing: Motion[] = chair
        ? []
        : a.place === "walk"
          ? ["walk", "calf"]
          : a.habit === "new"
            ? ["calf"]
            : ["rise", "calf"];
      if (n === 5) {
        const short: Motion[] = ["reset"];
        const pool = [...lead, ...alternates];
        for (let j = 0; j < 3; j++) {
          const next =
            j === 2 && standing.length
              ? standing[0]
              : pool.find((m) => !short.includes(m))!;
          short.push(next);
        }
        return [...short, "rest" as const];
      }
      const middle: Motion[] = [];
      const core = [
        ...lead.slice(0, 2),
        ...standing,
        ...lead.slice(2),
        ...alternates.filter((m) => !lead.includes(m)),
      ];
      for (let j = 0; j < n - 4; j++) {
        const prev = middle.at(-1) ?? start[1];
        const fits = (m: Motion) =>
          m !== prev && (j !== n - 5 || m !== ending[0]);
        const candidate = core[j] ?? lead[(j - core.length) % lead.length];
        // open, hands, reset and ankle always remain available.
        middle.push(fits(candidate) ? candidate : alternates.find(fits)!);
      }
      return [...start, ...middle, ...ending];
    }
    const steps = arrange(minutes, seated);
    return {
      day: i + 1,
      title: name,
      steps,
      ...(!seated ? { quiet: arrange(minutes, true) } : {}),
      ...(minutes > (custom ? 5 : 10)
        ? { quick: arrange(custom ? 5 : 10, seated) }
        : {}),
    };
  });
  const omit = label(
    questions.find((q) => q.field === "omit")!,
    a.omit,
  );
  return {
    version: courseVersion,
    summary: {
      label: target.title,
      duration: minutes,
      seated,
      active: custom?.active ?? (a.pace === "easy" ? 35 : 45),
      first: days[0],
      daily: clockLabel(a.daily),
      longest: clockLabel(a.longest),
      breaks: breaks[a.breaks],
      share:
        a.longest && a.daily ? Math.round((100 * a.longest) / a.daily) : null,
      tip: target.note + stations[a.station],
      rhythm: barriers[a.barrier],
      habit: habits[a.habit],
      omit,
      outline: days.map((d) => d.title),
    },
    days,
  };
}
export type Course = ReturnType<typeof buildCourse> & {
  summary: { insights?: Insights };
};
export function publicCourse(
  assessmentId: string,
  p: Course,
  subscription: SubscriptionDTO,
  computedAt: string,
  checkins: Check[],
  history: TrendPoint[] = [],
) {
  const { first, ...summary } = p.summary;
  const shared = {
    kind: "course" as const,
    assessmentId,
    computedAt,
    subscription,
    summary: {
      ...summary,
      first: { day: 1, title: first.title, steps: first.steps } as Lesson,
    },
    benefits: [
      "5 节完整课，按你的时间和场地编排",
      ...(summary.seated ? [] : ["临时不方便起身，可换全坐姿版"]),
      ...(first.quick
        ? ["时间紧时换成 " + first.quick.length + " 分钟版"]
        : []),
      ...(summary.insights
        ? ["对照历次测评，回看体感、连续坐时和身体变化"]
        : []),
      "记录每次感受，回看练习进度",
      "把课程加进自己的日历",
    ],
  };
  return subscription.active
    ? {
        ...shared,
        access: "full" as const,
        locked: false as const,
        details: {
          days: p.days,
          algorithmVersion: p.version,
          checkins,
          ...(summary.insights ? { history } : {}),
        },
      }
    : { ...shared, access: "preview" as const, locked: true as const };
}
export type CourseDTO = ReturnType<typeof publicCourse>;
export const sampleAnswers: Answers = {
  area: "shoulders",
  station: "laptop",
  daily: 495,
  longest: 155,
  breaks: "rare",
  barrier: "meetings",
  habit: "sometimes",
  pace: "steady",
  length: "12",
  place: "walk",
  omit: [],
};
