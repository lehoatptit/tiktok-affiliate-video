"use client";

import { useEffect, useState } from "react";
import type { Project } from "@/lib/types";
import { STATUS_LABEL, statusClass } from "@/lib/status";

export default function ProjectView({ initial }: { initial: Project }) {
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
        <h1 style={{ fontSize: 22 }}>{p.product_name}</h1>
        <p>
          <span className={`badge ${statusClass(p.status)}`}>{STATUS_LABEL[p.status]}</span>{" "}
          <span className="muted">{p.progress}</span>
        </p>
        {p.error && <p className="error">{p.error}</p>}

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
            <button className="secondary" disabled={busy} onClick={() => retry(true)}>Viết lại kịch bản</button>
          </div>
        )}

        {p.status === "done" && (
          <>
            <h2 style={{ marginTop: 24 }}>Đăng lên TikTok</h2>
            <ol className="muted">
              <li>Tải MP4 về điện thoại và đăng từ app TikTok.</li>
              <li>Bật nhãn <b>Nội dung do AI tạo</b> trong Cài đặt khác.</li>
              <li>Bấm <b>Thêm liên kết</b>, chọn <b>Sản phẩm</b> từ Showcase để gắn link affiliate.</li>
              <li>Bật <b>Tiết lộ nội dung</b> (nội dung thương mại), rồi dán caption.</li>
            </ol>
            <p className="hint">Xem kỹ video trước khi đăng: video AI có thể vẽ sai chi tiết sản phẩm.</p>
          </>
        )}
      </div>
    </div>
  );
}
