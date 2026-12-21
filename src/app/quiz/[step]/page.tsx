import { Quiz } from "@/features/quiz";
export default async function Page({
  params,
}: {
  params: Promise<{ step: string }>;
}) {
  const { step } = await params;
  return <Quiz key={step} stepKey={step} />;
}
