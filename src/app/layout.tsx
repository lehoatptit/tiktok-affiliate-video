import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tạo video affiliate TikTok",
  description: "Tạo video ngắn từ ảnh sản phẩm và prompt",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>
        <header className="topbar">
          <a href="/" className="brand">Video Affiliate</a>
          <nav className="nav">
            <a href="/">Video</a>
            <a href="/products">Sản phẩm</a>
            <a href="/tiktok">TikTok</a>
          </nav>
        </header>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
