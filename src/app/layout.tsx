import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import BottomTabs from "@/components/layout/BottomTabs";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "AI Team Member",
  description: "AI团队成员 - 培训小组智能协作平台",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className={inter.className}>
        <div className="flex flex-col h-screen max-h-screen">
          <main className="flex-1 overflow-hidden pb-14 sm:pb-0">{children}</main>
          <BottomTabs />
        </div>
      </body>
    </html>
  );
}
