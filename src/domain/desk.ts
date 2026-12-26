import { z } from "zod";
import type { CheckIn } from "./practice";
import type { SubscriptionDTO } from "./report";

export const deskSchema = z
  .object({
    focus: z.enum(["upper", "legs", "whole"]),
    bout: z.enum(["short", "hour", "long", "unknown"]),
    space: z.enum(["chair", "roam"]),
    window: z.enum(["one", "two", "three"]),
    cue: z.enum(["meeting", "task", "water"]),
  })
  .strict();
export type DeskAnswers = z.infer<typeof deskSchema>;
export type DeskField = keyof DeskAnswers;
export type DeskDraft = {
  id: string;
  version: number;
  schemaVersion: 3;
  status: "draft" | "submitted";
  answers: Partial<DeskAnswers>;
};
export const prompts: {
  field: DeskField;
  title: string;
  hint: string;
  art: string;
  options: [string, string, string][];
}[] = [
  {
    field: "focus",
    title: "坐久了，你最想怎么动一动？",
    hint: "想想最近一个工作日，选最常出现的感受。这里只记录活动偏好。",
    art: "office",
    options: [
      ["upper", "肩背发紧，想舒展上身", "长时间敲键盘、盯着屏幕"],
      ["legs", "双腿闲太久，想动动下肢", "坐着开会，脚下很少活动"],
      ["whole", "总是一个姿势，想换一换", "想从工作里抽身片刻"],
    ],
  },
  {
    field: "bout",
    title: "忙起来，通常一坐就是多久？",
    hint: "从坐下到下一次起身，只看连续的一段时间，不用算全天总和。",
    art: "reset",
    options: [
      ["short", "不到 30 分钟", "经常来回走动"],
      ["hour", "30 到 60 分钟", "大致一场会议"],
      ["long", "超过 60 分钟", "常常一忙就忘了时间"],
      ["unknown", "没留意过", "从观察一次开始"],
    ],
  },
  {
    field: "space",
    title: "工作间隙，方便离开座位吗？",
    hint: "按最常见的办公环境选。全程无需换装、垫子或健身器材。",
    art: "walk",
    options: [
      ["chair", "留在座位上", "动作幅度小，适合共享工位"],
      ["roam", "可以起身走一走", "有平整、安全的走动空间，也有稳固的椅子"],
    ],
  },
  {
    field: "window",
    title: "一次能留出几分钟？",
    hint: "按忙碌时也能做到的时间选。包含准备和休息，随时可以提前停下。",
    art: "march",
    options: [
      ["one", "1 分钟", "两场会之间"],
      ["two", "2 分钟", "交完手头这件事"],
      ["three", "3 分钟", "给自己一段完整的小休息"],
    ],
  },
  {
    field: "cue",
    title: "哪件事最能提醒你开始？",
    hint: "把活动接在每天都会发生的事后面，比记住一个新时间更省心。",
    art: "water",
    options: [
      ["meeting", "一场会结束", "关掉麦克风，先不打开下一页"],
      ["task", "完成一项任务", "发出邮件、保存文件之后"],
      ["water", "喝水时", "杯子放稳，空出双手"],
    ],
  },
];
export const optionLabel = (field: DeskField, key: string) =>
  prompts.find((p) => p.field === field)?.options.find(([k]) => k === key)?.[1];
export const moves = {
  open: {
    title: "坐姿开胸",
    art: "open",
    cue: "双脚踩稳，手臂自然垂下。肩膀轻轻向后下方放松，胸口微微向前上方展开。保持约 5 秒再放松。",
  },
  march: {
    title: "坐姿交替抬膝",
    art: "march",
    cue: "坐稳，手扶椅边。慢慢抬起一侧膝盖，脚稍稍离地，放稳再换边。左右各做几次。",
  },
  turn: {
    title: "坐姿轻转体",
    art: "turn",
    cue: "双脚踩地，双臂交叉放在胸前。保持髋部不动，上身向一侧轻转，回到中间再换边。只到舒适处。",
  },
  ankle: {
    title: "脚踝屈伸",
    art: "ankle",
    cue: "手扶椅边，一腿向前稍伸，脚离地。脚尖缓缓向前，再轻轻勾回，放下后换边。",
  },
  walk: {
    title: "离座慢走",
    art: "walk",
    cue: "在平整、无障碍的地方慢走，保持可以轻松交谈的节奏。先把手机收好，留心脚下。",
  },
  reset: {
    title: "坐稳，松一松肩",
    art: "reset",
    cue: "双脚平放，手臂自然下垂。让肩膀离开耳朵，放松双手，正常呼吸，留意哪里还在用力。",
  },
} as const;
export type Move = keyof typeof moves;
export const routineSchema = z.enum(["regular", "quiet", "quick"]);
export type Routine = z.infer<typeof routineSchema>;
export type DeskCheck = CheckIn & { routine?: Routine };
export type Break = {
  day: number;
  title: string;
  anchor: string;
  steps: Move[];
};
export const deskBenefits = [
  "5 个工作日的动作组合和分段计时",
  "随时切换座位版，忙时可缩到 1 分钟",
  "保存完成记录、回顾实际选择、导出日历",
];
const anchors = {
  meeting: [
    "上午第一场会后",
    "下一次电话结束后",
    "午后第一次讨论结束后",
    "合上会议笔记后",
    "本周最后一场会后",
  ],
  task: [
    "发出第一封消息后",
    "保存一份文件后",
    "午后完成第一件事后",
    "关闭一个任务窗口后",
    "发出今天的最后一份交付后",
  ],
  water: [
    "上午第一次放下水杯后",
    "午前喝水后",
    "午后第一杯水放下后",
    "下午喝水后",
    "下班前放好水杯后",
  ],
};
const focus = {
  upper: {
    label: "肩背舒展",
    tip: "把手放回键盘，看看肩膀是否不自觉地耸起。试着让键盘略低于肘部，把鼠标移近，手臂自然放松。",
    why: "从键盘前收回双手，给肩膀一次向后放松的机会。",
    pair: ["open", "turn"],
  },
  legs: {
    label: "下肢活动",
    tip: "坐回椅子，看看椅面前缘是否抵住膝后。试着留出约 2–3 厘米间隙，让大腿前后都得到支撑。",
    why: "给长时间没怎么动的腿和脚安排几次小幅活动。",
    pair: ["march", "ankle"],
  },
  whole: {
    label: "全身换姿",
    tip: "看看自己是否总向一边扭身。把常用屏幕和键盘移到正前方，椅背支撑腰部，再试试自然换姿。",
    why: "让上身和下肢轮流活动，给持续不变的坐姿一个间歇。",
    pair: ["open", "march"],
  },
} as const;
const bouts = {
  short: "你已经常常起身。挑一次自然空档活动就好，不用为了打卡再设闹钟。",
  hour: "你常连续坐半小时到一小时。给任务收尾时留个空档，再开始下一件事。",
  long: "你常常一坐超过一小时。长任务还没结束时，也可以把保存进度当作一次小休息的提示。",
  unknown: "下次坐下时看一眼时间，起身时再看一次。先了解自己通常连续坐多久。",
};
export const deskVersion = "workday-v1";
export function buildDesk(a: DeskAnswers) {
  const minutes = { one: 1, two: 2, three: 3 }[a.window];
  const seated = a.space === "chair";
  const {
    label,
    why,
    tip,
    pair: [x, y],
  } = focus[a.focus];
  const z: Move = a.focus === "legs" ? "open" : "ankle";
  const end: Move = seated ? "reset" : "walk";
  const sequences: Move[][] = [
    [x, end, y, z, x, "reset"],
    [y, end, x, "reset", z, end],
    [z, seated ? x : end, y, x, z, end],
    ["reset", seated ? y : end, z, x, y, end],
    [x, y, z, "reset", x, end],
  ];
  const days = sequences.map((sequence, i): Break => {
    const steps = sequence.slice(0, minutes * 2);
    if (!seated && !steps.includes("walk")) steps[steps.length - 1] = "walk";
    return {
      day: i + 1,
      title: moves[steps[0]].title + " · " + moves[steps[1]].title,
      anchor: anchors[a.cue][i],
      steps,
    };
  });
  return {
    version: deskVersion,
    summary: {
      tip,
      label,
      why,
      bout: bouts[a.bout],
      cue: optionLabel("cue", a.cue)!,
      duration: minutes,
      seated,
      first: days[0],
    },
    days,
  };
}
export type DeskPlan = ReturnType<typeof buildDesk>;
export function routineSteps(day: Break, routine: Routine) {
  if (routine === "quiet")
    return day.steps.map((m, i) =>
      m === "walk"
        ? day.steps[i - 1] === "reset" || day.steps[i + 1] === "reset"
          ? "march"
          : "reset"
        : m,
    );
  if (routine === "quick") return day.steps.slice(0, 2);
  return day.steps;
}
export function deskResult(
  assessmentId: string,
  plan: DeskPlan,
  subscription: SubscriptionDTO,
  computedAt: string,
  checkins: DeskCheck[],
) {
  const shared = {
    kind: "desk" as const,
    assessmentId,
    computedAt,
    subscription,
    summary: plan.summary,
    benefits: [
      deskBenefits[0],
      plan.summary.seated
        ? plan.summary.duration === 1
          ? "每天 1 分钟，全程坐姿"
          : "留在座位练习，忙时缩到 1 分钟"
        : plan.summary.duration === 1
          ? "每次 1 分钟，支持切换座位版"
          : deskBenefits[1],
      deskBenefits[2],
    ],
  };
  return subscription.active
    ? {
        ...shared,
        access: "full" as const,
        locked: false as const,
        details: { days: plan.days, checkins, algorithmVersion: plan.version },
      }
    : { ...shared, access: "preview" as const, locked: true as const };
}
export type DeskResult = ReturnType<typeof deskResult>;
