"use client";

import { useEffect, useState } from "react";
import type { Project } from "@/lib/types";
import VideoCard from "./VideoCard";

/** Lưới video tự cập nhật khi còn video đang chạy. */
export default function LiveGrid({ initial, limit }: { initial: Project[]; limit: number }) {
  const [items, setItems] = useState(initial);
  const running = items.some((p) => p.status !== "done" && p.status !== "failed");
  useEffect(() => {
    if (!running) return;
    const t = setInterval(async () => {
      const res = await fetch(`/api/projects?limit=${limit}`, { cache: "no-store" });
      if (res.ok) setItems(await res.json());
    }, 4000);
    return () => clearInterval(t);
  }, [running, limit]);

  if (!items.length) {
    return (
      <div className="card empty">
        <b>Chưa có video nào</b>
        Bắt đầu bằng <a href="/batch">Tạo hàng loạt</a> hoặc <a href="/create">Video bán hàng</a>.
      </div>
    );
  }
  return (
    <div className="vgrid">
      {items.map((p) => (
        <VideoCard key={p.id} p={p} />
      ))}
    </div>
  );
}
