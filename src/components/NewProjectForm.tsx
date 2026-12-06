"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export interface FormDefaults {
  product_name?: string;
  product_info?: string;
  prompt?: string;
}

export default function NewProjectForm({ defaults = {} }: { defaults?: FormDefaults }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [previews, setPreviews] = useState<string[]>([]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/projects", { method: "POST", body: new FormData(e.currentTarget) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Lỗi ${res.status}`);
      router.push(`/projects/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card">
      <h2>Tạo video mới</h2>

      <label htmlFor="product_name">Tên sản phẩm *</label>
      <input id="product_name" name="product_name" type="text" required placeholder="Bình giữ nhiệt inox 500ml" defaultValue={defaults.product_name} />

      <label htmlFor="product_info">Thông tin sản phẩm</label>
      <textarea
        id="product_info"
        name="product_info"
        defaultValue={defaults.product_info}
        placeholder="Chất liệu, kích thước, công dụng chính... AI chỉ nói những gì có ở đây và trong ảnh."
      />

      <label htmlFor="prompt">Prompt / phong cách video</label>
      <textarea id="prompt" name="prompt" placeholder="VD: review vui vẻ cho dân văn phòng, nhấn mạnh giữ nóng lâu" defaultValue={defaults.prompt} />

      <label htmlFor="images">Ảnh sản phẩm * (1-9 ảnh, JPG/PNG/WebP)</label>
      <input
        id="images"
        name="images"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        required
        onChange={(e) => setPreviews(Array.from(e.target.files ?? []).map((f) => URL.createObjectURL(f)))}
      />
      {previews.length > 0 && (
        <div className="thumbs">
          {previews.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt="" />
          ))}
        </div>
      )}
      <p className="hint">Ảnh rõ nét, nền sạch giúp video AI giữ đúng hình dạng sản phẩm.</p>

      <div className="row">
        <button type="submit" disabled={busy}>{busy ? "Đang gửi..." : "Tạo video"}</button>
      </div>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
