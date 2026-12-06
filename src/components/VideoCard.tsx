"use client";

import type { Project } from "@/lib/types";
import { STATUS_LABEL, statusClass } from "@/lib/status";
import { QcBadge } from "./QcPanel";

export function videoUrl(p: Project): string | null {
  return p.status === "done" && p.output ? `/api/projects/${p.id}/files/${p.output}?v=${encodeURIComponent(p.updated_at)}` : null;
}

export default function VideoCard({
  p,
  selected,
  onToggle,
}: {
  p: Project;
  selected?: boolean;
  onToggle?: (id: string) => void;
}) {
  const url = videoUrl(p);
  const running = p.status !== "done" && p.status !== "failed";
  return (
    <div className={`vcard${selected ? " selected" : ""}`}>
      <div className="media">
        {onToggle && (
          <span className="check" onClick={() => onToggle(p.id)} role="checkbox" aria-checked={selected}>
            {selected ? "✓" : ""}
          </span>
        )}
        <div className="tags">
          <span className={`badge ${statusClass(p.status)}`}>{STATUS_LABEL[p.status]}</span>
          <QcBadge qc={p.qc} />
        </div>
        <a href={`/projects/${p.id}`}>
          {url ? (
            <video
              src={url}
              muted
              loop
              playsInline
              preload="metadata"
              onMouseEnter={(e) => void e.currentTarget.play().catch(() => {})}
              onMouseLeave={(e) => e.currentTarget.pause()}
            />
          ) : (
            <div className="placeholder">
              {running && (
                <div className="progress">
                  <i />
                </div>
              )}
              <span>{p.status === "failed" ? "Lỗi, mở để xem chi tiết" : p.progress || "Đang chờ"}</span>
            </div>
          )}
        </a>
      </div>
      <div className="body">
        <a href={`/projects/${p.id}`} className="title">
          {p.product_name}
        </a>
        <div className="meta">
          {p.kind === "prompt" ? "Prompt" : "Bán hàng"}
          {p.batch_id ? ` · #${p.variant}` : ""} · {new Date(p.created_at).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })}
          {p.cost && p.cost.total > 0 ? ` · $${p.cost.total.toFixed(3)}` : ""}
        </div>
      </div>
    </div>
  );
}
