import type { Metadata } from "next";
import "./globals.css";
import "./studio.css";
import { SessionProvider } from "@/features/session-context";

export const metadata: Metadata = {
  title: {
    default: "舒展 Studio · 找到自己的轻运动节奏",
    template: "%s · 舒展 Studio",
  },
  description:
    "从了解自己开始，找到适合你的居家轻运动节奏。分步健康测评、免费 BMI 摘要与完整报告演示。",
  robots: { index: false, follow: false },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body>
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
