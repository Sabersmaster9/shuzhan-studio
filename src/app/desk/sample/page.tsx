import { demoPortrait, buildIntegrated, trendPoint } from "@/domain/integrated";
import { publicCourse } from "@/domain/course";
import { CourseExample } from "@/features/course-report";
export const metadata = { title: "工作日身体报告与五日课表示例" };
export default function Page() {
  const plan = buildIntegrated(demoPortrait);
  const current = trendPoint(
    demoPortrait,
    "2026-01-01T00:00:00Z",
    demoPortrait.area,
  );
  const examples = [
    {
      ...current,
      date: "2025-12-11T00:00:00Z",
      tension: 6,
      weight: 62.8,
      waist: 79,
      sleep: 6,
      longest: 205,
    },
    {
      ...current,
      date: "2025-12-18T00:00:00Z",
      tension: 8,
      weight: 62.4,
      waist: null,
      sleep: 5.5,
      longest: 180,
    },
    {
      ...current,
      date: "2025-12-25T00:00:00Z",
      tension: 5,
      weight: 62.7,
      sleep: 7,
      longest: 130,
    },
    current,
  ];
  const example = (active: boolean) =>
    publicCourse(
      "sample",
      plan,
      { active, expiresAt: null },
      "2026-01-01T00:00:00Z",
      plan.days.map(({ day }) => ({ day, version: 0, completedAt: null })),
      examples,
    );
  return <CourseExample full={example(true)} preview={example(false)} />;
}
