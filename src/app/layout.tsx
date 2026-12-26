import type { Metadata } from "next";
import "./globals.css";
import "./studio.css";
import "./work.css";
import { SessionProvider } from "@/features/session-context";

export const metadata: Metadata = {
  title: {
    default: "舒展 Studio · 久坐上班族的工位轻运动",
    template: "%s · 舒展 Studio",
  },
  description:
    "散会、交稿、喝水后，跟着做 1 到 3 分钟的工位轻运动。免费体验第一天，定制适合你的工作日计划。",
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
