"use client";

import { useState } from "react";

interface Char {
  id: string;
  name: string;
  description: string;
}

export default function Characters({ initial }: { initial: Char[] }) {
  const [items, setItems] = useState(initial);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setError("");
    const res = await fetch("/api/characters", { method: "POST", body: new FormData(form) });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error ?? `Lỗi ${res.status}`);
    setItems([...items, data].sort((a, b) => a.name.localeCompare(b.name)));
    form.reset();
    setPreview("");
  }

  async function remove(id: string) {
    if (!window.confirm("Xoá nhân vật này? Video đã tạo không bị ảnh hưởng.")) return;
    const res = await fetch(`/api/characters/${id}`, { method: "DELETE" });
    if (res.ok) setItems(items.filter((c) => c.id !== id));
  }

  return (
    <div className="grid-2" style={{ gridTemplateColumns: "minmax(0,1.6fr) minmax(280px,1fr)" }}>
      <div>
        {items.length ? (
          <div className="char-grid">
            {items.map((c) => (
              <div className="char" key={c.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/characters/${c.id}/image`} alt={c.name} />
                <div className="body">
                  <b>{c.name}</b>
                  <div className="muted" style={{ fontSize: 12, minHeight: 32 }}>
                    {c.description || "Chưa có mô tả"}
                  </div>
                  <div className="row" style={{ marginTop: 8 }}>
                    <a className="button secondary" href="/batch" style={{ padding: "5px 10px", fontSize: 12 }}>
                      Dùng
                    </a>
                    <span className="spacer" />
                    <button type="button" className="ghost" onClick={() => remove(c.id)}>
                      Xoá
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="card empty">
            <b>Chưa có nhân vật</b>
            Thêm ảnh chân dung để video giữ cùng một gương mặt qua nhiều cảnh.
          </div>
        )}
      </div>
      <form className="card" onSubmit={add}>
        <h2>Thêm nhân vật</h2>
        <label htmlFor="cname">Tên *</label>
        <input id="cname" name="name" required placeholder="Linh, reviewer văn phòng" />
        <label htmlFor="cdesc">Mô tả ngoại hình (tiếng Anh cho AI dễ hiểu)</label>
        <textarea id="cdesc" name="description" placeholder="young Vietnamese woman, shoulder-length black hair, white blouse" />
        <label htmlFor="cimg">Ảnh chân dung *</label>
        <input
          id="cimg"
          name="image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          required
          onChange={(e) => {
            const f = e.target.files?.[0];
            setPreview(f ? URL.createObjectURL(f) : "");
          }}
        />
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" style={{ width: 120, borderRadius: 10, marginTop: 10 }} />
        )}
        <p className="hint">Chỉ dùng ảnh của bạn hoặc người đã đồng ý. Ảnh nhìn thẳng, rõ mặt cho kết quả tốt nhất.</p>
        <div className="row">
          <button type="submit" disabled={busy}>
            {busy ? "Đang lưu..." : "Lưu nhân vật"}
          </button>
        </div>
        {error && <p className="error">{error}</p>}
      </form>
    </div>
  );
}
