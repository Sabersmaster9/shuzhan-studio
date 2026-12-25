import { z } from "zod";
import { timeSchema, type Answers, type TimeLimit } from "./assessment";

const blockSchema = z.object({
  name: z.string(),
  cue: z.string(),
  minutes: z.number().int().positive(),
});
export const practiceSchema = z.object({
  version: z.literal("week-v1"),
  limit: timeSchema.nullable(),
  rationale: z.string(),
  sessions: z
    .array(
      z.object({
        day: z.number().int().min(1).max(7),
        title: z.string(),
        minutes: timeSchema,
        blocks: z.array(blockSchema).length(4),
      }),
    )
    .min(1)
    .max(7),
});
export type Practice = z.infer<typeof practiceSchema>;
export type CheckIn = {
  day: number;
  version: number;
  completedAt: string | null;
};

const moves = {
  march: [
    "坐姿交替抬膝",
    "坐直，双手扶住椅面两侧。屈膝抬起一条腿，缓缓放下，换侧。每侧最多 5 次。",
  ],
  twist: [
    "坐姿转体",
    "脚掌踩实，双臂交叉搭肩，保持骨盆不动。向两侧轻转上身，各停 5 秒，每侧最多 5 次。",
  ],
  stand: [
    "椅子坐站",
    "坐在稳固的椅子前沿，双脚与髋同宽。稍向前倾，目视前方，缓慢站起再坐下，最多 5 次。",
  ],
  chest: [
    "坐姿开胸",
    "坐直，肩膀向后下方放松，双臂向两侧打开。胸口轻轻向前上方伸展，每次 5–10 秒，最多 5 次。",
  ],
};
const sequence = {
  lose: ["march", "twist", "chest", "march"],
  maintain: ["twist", "chest", "march", "twist"],
  gain: ["stand", "march", "stand", "chest"],
} as const;

// The user's time budget caps each session. Never add extra training days to make up a shortfall.
export function createPractice(a: Answers, limit: TimeLimit | null): Practice {
  const { days, duration } = {
    rarely: { days: [1, 3, 6], duration: 10 },
    sometimes: { days: [1, 3, 6], duration: 20 },
    regularly: { days: [1, 3, 6], duration: 30 },
    often: { days: [1, 3, 5, 7], duration: 30 },
  }[a.exercise];
  const minutes = timeSchema.parse(Math.min(limit ?? duration, duration));
  const habit = {
    rarely: "目前每周运动不足一次",
    sometimes: "目前每周运动 1–2 次",
    regularly: "目前每周运动 3–4 次",
    often: "目前每周运动至少 5 次",
  }[a.exercise];
  const why = {
    lose: "以轻松步行为主，配合坐姿活动",
    maintain: "用转体和开胸穿插日常走动",
    gain: "安排两次椅子坐站，练习下肢发力",
  }[a.goal];
  const timing =
    limit && limit < duration
      ? "按你选的时间缩短每次练习，不额外加天。"
      : "可替换原有活动，不必叠加。";
  const walk =
    a.activity === "sedentary"
      ? "离开座位，在平地慢走。可以拆成几段，累了就休息。"
      : "选一段平坦的路，以能轻松交谈的速度走。当天活动已多时可以缩短。";
  return practiceSchema.parse({
    version: "week-v1",
    limit,
    rationale: `你${habit}。这周${why}，安排 ${days.length} 次，每次 ${minutes} 分钟。${timing}`,
    sessions: days.map((day, i) => {
      const [name, cue] = moves[sequence[a.goal][i]];
      return {
        day,
        title: name,
        minutes,
        blocks: [
          {
            name: "轻松热身",
            minutes: 2,
            cue: "在平地慢走，让双臂自然摆动，保持呼吸顺畅。",
          },
          { name, minutes: 3, cue: cue + " 余下时间休息，不用反复做满。" },
          { name: "自在步行", minutes: minutes - 7, cue: walk },
          {
            name: "放慢节奏",
            minutes: 2,
            cue: "逐渐放慢脚步，放松双肩。留意呼吸和身体感受。",
          },
        ],
      };
    }),
  });
}
