import { buildCourse, sampleAnswers, publicCourse } from "@/domain/course";
import { CourseExample } from "@/features/course-report";
export const metadata = { title: "五日课表示例" };
export default function Page() {
  const plan = buildCourse(sampleAnswers);
  const example = (active: boolean) =>
    publicCourse(
      "sample",
      plan,
      { active, expiresAt: null },
      "2026-01-01T00:00:00Z",
      plan.days.map(({ day }) => ({ day, version: 0, completedAt: null })),
    );
  return <CourseExample full={example(true)} preview={example(false)} />;
}
