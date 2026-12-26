import { buildDesk, deskResult } from "@/domain/desk";
import { DeskExample } from "@/features/desk-report";
export const metadata = { title: "工位轻运动方案示例" };
export default function Page() {
  const plan = buildDesk({
    focus: "upper",
    bout: "long",
    space: "roam",
    window: "two",
    cue: "meeting",
  });
  const example = (active: boolean) =>
    deskResult(
      "sample",
      plan,
      { active, expiresAt: null },
      "2026-01-01T00:00:00Z",
      plan.days.map(({ day }) => ({ day, version: 0, completedAt: null })),
    );
  return <DeskExample full={example(true)} preview={example(false)} />;
}
