import { z } from "zod";
import { questions, moves, type Motion } from "./course";
import { buildIntegrated, demoPortrait, type Portrait } from "./integrated";
const library: {
  title: string;
  description: string;
  art: string;
  config: Partial<Portrait>;
}[] = [
  {
    title: "肩颈松一松",
    description: "屏幕看久了，放下鼠标活动肩背。",
    art: "open",
    config: { area: "shoulders", place: "chair", length: "5" },
  },
  {
    title: "唤醒双腿",
    description: "坐着抬膝，再扶着椅背踮脚。",
    art: "march",
    config: { area: "lower", place: "stand", length: "10" },
  },
  {
    title: "全身舒展",
    description: "活动全身，起身走一小段路。",
    art: "walk",
    config: { area: "all", place: "walk", length: "15" },
  },
];

const motion = z.enum(Object.keys(moves) as [Motion, ...Motion[]]);
export const trialArt = library.map((t) => t.art);
export const trial = z
  .object({
    title: z.string().trim().min(2).max(16),
    description: z.string().trim().min(2).max(52),
    live: z.boolean(),
    steps: z
      .array(motion)
      .refine(
        (steps) =>
          [5, 10, 15].includes(steps.length) &&
          steps[0] === "reset" &&
          steps.at(-1) === "rest" &&
          steps.every((m, i) => !i || steps[i - 1] !== m),
      ),
  })
  .strict();
export const edition = z
  .object({
    trials: z
      .array(trial)
      .length(library.length)
      .refine(
        (rows) =>
          rows.some((t) => t.live) &&
          new Set(rows.map((t) => t.title)).size === rows.length,
      ),
    prompts: z
      .array(
        z
          .object({
            title: z.string().trim().min(3).max(54),
            hint: z.string().trim().min(2).max(108),
          })
          .strict(),
      )
      .length(questions.length),
  })
  .strict();
export type Catalog = z.infer<typeof edition>;
export const initialCatalog: Catalog = {
  trials: library.map(({ title, description, config }) => ({
    title,
    description,
    live: true,
    steps: buildIntegrated({ ...demoPortrait, ...config }).days[0].steps,
  })),
  prompts: questions.map(({ title, hint }) => ({ title, hint })),
};
export const roles = {
  member: "普通会员",
  editor: "内容编辑",
  analyst: "数据分析员",
  admin: "管理员",
};
export type Role = keyof typeof roles;
export type Account = { username: string; role: Role; code: string };
export type LiveTrial = Catalog["trials"][number] & { art: string };
export function trialCards(data: Catalog) {
  return data.trials
    .map((item, i) => ({ ...item, art: library[i].art }))
    .filter((t) => t.live);
}
