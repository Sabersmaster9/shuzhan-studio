import type { Metadata } from "next";
import "./globals.css";
import "./studio.css";
import "./work.css";
import "./courses.css";
import "./account.css";
import "./portrait.css";
import { SessionProvider } from "@/features/session-context";

export const metadata: Metadata = {
  title: {
    default: "舒展 Studio · 久坐上班族的工位轻运动",
    template: "%s · 舒展 Studio",
  },
  description:
    "适合久坐上班族的 5、10 或 15 分钟轻运动。选择想活动的部位、办公空间和节奏，定制五日课表。",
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
