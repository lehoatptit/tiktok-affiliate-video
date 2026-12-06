import type { Metadata } from "next";
import { headers } from "next/headers";
import Sidebar from "@/components/Sidebar";
import { config } from "@/lib/config";
import { getStats } from "@/lib/db";
import "./globals.css";

export const metadata: Metadata = {
  title: "AFF Studio",
  description: "Tạo video affiliate TikTok hàng loạt bằng AI",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const path = (await headers()).get("x-pathname") ?? "";
  // Trang công khai (chính sách, điều khoản) không cần menu.
  const bare = path === "/privacy" || path === "/terms";
  let running = 0;
  if (!bare) {
    try {
      running = getStats().running;
    } catch {
      running = 0;
    }
  }
  return (
    <html lang="vi">
      <body>
        {bare ? (
          <main className="container" style={{ maxWidth: 820, margin: "0 auto" }}>{children}</main>
        ) : (
          <div className="app">
            <Sidebar
              running={running}
              mode={{ video: config.videoProvider, voice: config.ttsProvider, ai: Boolean(config.anthropicKey) }}
            />
            <div className="main">{children}</div>
          </div>
        )}
      </body>
    </html>
  );
}
