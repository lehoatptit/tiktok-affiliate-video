"use client";

import { useEffect, useState } from "react";
import type { Project } from "@/lib/types";
import { formatUsd } from "./QcPanel";
import VideoCard from "./VideoCard";

export default function BatchView({ batchId, initial }: { batchId: string; initial: Project[] }) {
  const [items, setItems] = useState(initial);
  const running = items.some((p) => p.status !== "done" && p.status !== "failed");

  useEffect(() => {
    if (!running) return;
    const t = setInterval(async () => {
      const res = await fetch(`/api/batches/${batchId}`, { cache: "no-store" });
      if (res.ok) setItems(await res.json());
    }, 4000);
    return () => clearInterval(t);
  }, [batchId, running]);

  const done = items.filter((p) => p.status === "done").length;
  const total = items.reduce((s, p) => s + (p.cost?.total ?? 0), 0);

  return (
    <>
      <div className="card">
        <h2>{items[0]?.kind === "prompt" ? `${items.length} video từ prompt` : `${items[0]?.product_name}: ${items.length} phiên bản`}</h2>
        <div className="progress" style={{ marginBottom: 8, width: "100%" }}><i style={{ width: `${(done / items.length) * 100}%`, animation: "none" }} /></div>
        <p className="muted">
          Xong {done}/{items.length}
          {total > 0 && <> · Chi phí ước tính {formatUsd(total)}</>}
        </p>
        <div className="row">
          {done > 0 && (
            <a className="button" href={`/api/batches/${batchId}/zip`}>
              Tải ZIP ({done} video + caption)
            </a>
          )}
        </div>
        <p className="hint">Đăng các phiên bản cách nhau vài giờ, xem video nào giữ chân người xem tốt nhất rồi làm thêm theo hướng đó.</p>
      </div>

      <div className="vgrid" style={{ marginTop: 18 }}>
        {items.map((p) => (
          <VideoCard key={p.id} p={p} />
        ))}
      </div>
    </>
  );
}
