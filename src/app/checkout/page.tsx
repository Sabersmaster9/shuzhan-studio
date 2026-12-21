import { Checkout } from "@/features/results";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ assessment?: string }>;
}) {
  const { assessment } = await searchParams;
  return <Checkout assessmentId={assessment ?? "missing"} />;
}
