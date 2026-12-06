"use client";

import { useEffect, useState } from "react";
import type { Project } from "@/lib/types";
import { STATUS_LABEL, statusClass } from "@/lib/status";
import { QcBadge, formatUsd } from "./QcPanel";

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
        <h1 style={{ fontSize: 22 }}>{items[0]?.product_name}: {items.length} phiên bản</h1>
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

      <div className="batch-grid">
        {items.map((p) => (
          <a key={p.id} href={`/projects/${p.id}`} className="card batch-item">
            {p.status === "done" && p.output ? (
              <video src={`/api/projects/${p.id}/files/${p.output}?v=${encodeURIComponent(p.updated_at)}`} muted playsInline preload="metadata" />
            ) : (
              <div className="placeholder">{p.progress || STATUS_LABEL[p.status]}</div>
            )}
            <div style={{ marginTop: 8 }}>
              <b>Phiên bản {p.variant}</b> <span className={`badge ${statusClass(p.status)}`}>{STATUS_LABEL[p.status]}</span>{" "}
              <QcBadge qc={p.qc} />
            </div>
            {p.script && <div className="muted" style={{ marginTop: 4 }}>{p.script.hook}</div>}
          </a>
        ))}
      </div>
    </>
  );
}
