import { DeskQuiz } from "@/features/desk-quiz";
export const metadata = { title: "工位轻运动测评" };
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <DeskQuiz id={(await params).id} />;
}
