"use client";

import { useEffect, useState } from "react";
import type { TikTokUpload } from "@/lib/db";

interface Account {
  open_id: string;
  display_name: string;
}

const UPLOAD_LABEL: Record<string, string> = {
  UPLOADING: "Đang tải lên",
  SENT: "Đã gửi",
  PROCESSING_UPLOAD: "TikTok đang xử lý",
  SEND_TO_USER_INBOX: "Đã vào hộp thư TikTok",
  PUBLISH_COMPLETE: "Đã đăng",
  FAILED: "TikTok báo lỗi",
  ERROR: "Lỗi",
};

export default function TikTokPublish({ projectId, accounts }: { projectId: string; accounts: Account[] }) {
  const [openId, setOpenId] = useState(accounts[0]?.open_id ?? "");
  const [uploads, setUploads] = useState<TikTokUpload[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/projects/${projectId}/tiktok`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then(setUploads)
      .catch(() => {});
  }, [projectId]);

  async function send() {
    setBusy(true);
    setError("");
    const res = await fetch(`/api/projects/${projectId}/tiktok`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ open_id: openId }),
    });
    const data = await res.json().catch(() => ({}));
    if (data.uploads) setUploads(data.uploads);
    if (!res.ok) setError(data.error ?? `Lỗi ${res.status}`);
    setBusy(false);
  }

  const name = (id: string) => accounts.find((a) => a.open_id === id)?.display_name || id.slice(0, 8);

  return (
    <>
      <h2 style={{ marginTop: 24 }}>Đăng lên TikTok</h2>
      {accounts.length === 0 ? (
        <p className="muted">
          Chưa kết nối TikTok. <a href="/tiktok">Kết nối tài khoản</a> để gửi video nháp thẳng vào app, hoặc tải MP4 về và đăng tay.
        </p>
      ) : (
        <div className="row" style={{ alignItems: "center" }}>
          <select value={openId} onChange={(e) => setOpenId(e.target.value)}>
            {accounts.map((a) => (
              <option key={a.open_id} value={a.open_id}>{a.display_name || a.open_id}</option>
            ))}
          </select>
          <button onClick={send} disabled={busy || !openId}>{busy ? "Đang gửi..." : "Gửi nháp lên TikTok"}</button>
        </div>
      )}
      {error && <p className="error">{error}</p>}
      {uploads.length > 0 && (
        <ul className="list">
          {uploads.map((u) => (
            <li key={u.id}>
              <div>
                {name(u.open_id)}
                <div className="muted">{new Date(u.created_at).toLocaleString("vi-VN")}</div>
                {u.error && <div className="error">{u.error}</div>}
              </div>
              <span className={`badge ${u.status === "ERROR" || u.status === "FAILED" ? "failed" : u.status === "PUBLISH_COMPLETE" ? "done" : "working"}`}>
                {UPLOAD_LABEL[u.status] ?? u.status}
              </span>
            </li>
          ))}
        </ul>
      )}
      <ol className="muted">
        <li>Mở thông báo trong app TikTok (hoặc tải MP4 về đăng tay).</li>
        <li>Bấm <b>Thêm liên kết</b>, chọn <b>Sản phẩm</b> từ Showcase để gắn link affiliate.</li>
        <li>Bật nhãn <b>Nội dung do AI tạo</b> và <b>Tiết lộ nội dung</b> (nội dung thương mại), dán caption, rồi đăng.</li>
      </ol>
      <p className="hint">Xem kỹ video trước khi đăng: video AI có thể vẽ sai chi tiết sản phẩm.</p>
    </>
  );
}
