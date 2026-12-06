"use client";

import { useEffect, useState } from "react";
import type { Project } from "@/lib/types";
import { STATUS_LABEL, statusClass } from "@/lib/status";
import TikTokPublish from "./TikTokPublish";
import EditPanel from "./EditPanel";
import { CostLine, QcPanel } from "./QcPanel";

export default function ProjectView({
  initial,
  accounts,
}: {
  initial: Project;
  accounts: { open_id: string; display_name: string }[];
}) {
  const [p, setP] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const running = p.status !== "done" && p.status !== "failed";

  useEffect(() => {
    if (!running) return;
    const t = setInterval(async () => {
      const res = await fetch(`/api/projects/${p.id}`, { cache: "no-store" });
      if (res.ok) setP(await res.json());
    }, 3000);
    return () => clearInterval(t);
  }, [p.id, running]);

  async function retry(rewrite: boolean) {
    setBusy(true);
    const res = await fetch(`/api/projects/${p.id}/retry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rewrite_script: rewrite }),
    });
    if (res.ok) setP(await res.json());
    setBusy(false);
  }

  const fileUrl = (name: string) => `/api/projects/${p.id}/files/${name}`;
  // Dấu ? nối vào URL để trình duyệt tải lại video sau khi tạo lại.
  const videoUrl = p.output ? `${fileUrl(p.output)}?v=${encodeURIComponent(p.updated_at)}` : null;
  const captionText = p.script
    ? `${p.script.caption}\n\n${p.script.hashtags.map((h) => `#${h}`).join(" ")}`
    : "";

  return (
    <div className="detail">
      <div>
        {p.status === "done" && videoUrl ? (
          <video src={videoUrl} controls playsInline />
        ) : (
          <div className="placeholder">
            {p.status === "failed" ? "Tạo video thất bại" : `${STATUS_LABEL[p.status]}...\n${p.progress}`}
          </div>
        )}
        {p.status === "done" && videoUrl && (
          <div className="row">
            <a className="button" href={`${fileUrl(p.output!)}?download=1`}>Tải MP4</a>
          </div>
        )}
      </div>

      <div className="card">
        <h2 style={{ fontSize: 20 }}>{p.product_name}</h2>
        <p>
          <span className={`badge ${statusClass(p.status)}`}>{STATUS_LABEL[p.status]}</span>{" "}
          <span className="muted">{p.progress}</span>
        </p>
        {p.error && <p className="error">{p.error}</p>}
        <CostLine cost={p.cost} />
        {p.batch_id && (
          <p className="muted">
            Phiên bản {p.variant} trong <a href={`/batches/${p.batch_id}`}>loạt video A/B</a>
          </p>
        )}

        {p.kind === "prompt" && (
          <>
            <h3 style={{ marginTop: 16 }}>Prompt</h3>
            <div className="copybox">{p.prompt}</div>
          </>
        )}

        <div className="thumbs">
          {p.images.map((img) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={img} src={fileUrl(img)} alt="" />
          ))}
        </div>

        {p.script && (
          <>
            <h2 style={{ marginTop: 20 }}>Caption</h2>
            <div className="copybox">{captionText}</div>
            <div className="row">
              <button
                className="secondary"
                onClick={async () => {
                  await navigator.clipboard.writeText(captionText);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? "Đã chép" : "Chép caption"}
              </button>
            </div>

            <h2 style={{ marginTop: 20 }}>Kịch bản</h2>
            {p.script.scenes.map((s, i) => (
              <div key={i} className="scene">
                {s.voiceover}
                <small>Cảnh {i + 1}, ảnh {s.image_index + 1}: {s.visual_prompt}</small>
              </div>
            ))}
          </>
        )}

        {!running && (
          <div className="row">
            <button className="secondary" disabled={busy} onClick={() => retry(false)}>Tạo lại video</button>
            {p.kind !== "prompt" && (
              <button className="secondary" disabled={busy} onClick={() => retry(true)}>Viết lại kịch bản</button>
            )}
          </div>
        )}

        {p.status === "done" && <QcPanel qc={p.qc} />}
        {!running && p.script && <EditPanel key={p.updated_at} project={p} onChange={setP} />}
        {p.status === "done" && <TikTokPublish projectId={p.id} accounts={accounts} />}
      </div>
    </div>
  );
}
