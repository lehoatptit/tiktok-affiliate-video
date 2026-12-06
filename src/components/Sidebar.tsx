"use client";

import { usePathname } from "next/navigation";
import Icon from "./Icon";

interface NavItem {
  href: string;
  label: string;
  icon: string;
}

const SECTIONS: { title?: string; items: NavItem[] }[] = [
  { items: [{ href: "/", label: "Tổng quan", icon: "home" }] },
  {
    title: "Tạo nội dung",
    items: [
      { href: "/batch", label: "Tạo hàng loạt", icon: "layers" },
      { href: "/create", label: "Video bán hàng", icon: "bag" },
    ],
  },
  {
    title: "Quản lý",
    items: [
      { href: "/library", label: "Thư viện", icon: "film" },
      { href: "/characters", label: "Nhân vật", icon: "user" },
      { href: "/products", label: "Sản phẩm & xu hướng", icon: "chart" },
    ],
  },
  {
    title: "Xuất bản",
    items: [{ href: "/tiktok", label: "TikTok", icon: "send" }],
  },
  { title: "Hệ thống", items: [{ href: "/settings", label: "Cài đặt", icon: "gear" }] },
];

export default function Sidebar({ running, mode }: { running: number; mode: { video: string; voice: string; ai: boolean } }) {
  const path = usePathname();
  const isActive = (href: string) =>
    href === "/"
      ? path === "/"
      : path.startsWith(href) ||
        (href === "/library" && (path.startsWith("/projects") || path.startsWith("/batches")));

  return (
    <aside className="sidebar">
      <a href="/" className="logo" style={{ textDecoration: "none" }}>
        <span className="logo-mark">▶</span> AFF Studio
      </a>
      {SECTIONS.map((sec, i) => (
        <div key={i}>
          {sec.title && <div className="nav-section">{sec.title}</div>}
          {sec.items.map((it) => (
            <a key={it.href} href={it.href} className={`nav-link${isActive(it.href) ? " active" : ""}`}>
              <Icon name={it.icon} />
              {it.label}
              {it.href === "/library" && running > 0 && <span className="nav-badge">{running}</span>}
            </a>
          ))}
        </div>
      ))}
      <div className="sidebar-foot">
        <div>
          <span className={`dot ${mode.ai ? "ok" : "off"}`} />
          Kịch bản: {mode.ai ? "Claude" : "mẫu (thử)"}
        </div>
        <div>
          <span className={`dot ${mode.video === "fal" ? "ok" : "warn"}`} />
          Video: {mode.video === "fal" ? "AI (fal.ai)" : "thử nghiệm"}
        </div>
        <div>
          <span className={`dot ${mode.voice !== "silent" ? "ok" : "warn"}`} />
          Giọng: {mode.voice === "silent" ? "tắt" : mode.voice === "google" ? "Google" : "FPT.AI"}
        </div>
      </div>
    </aside>
  );
}
