"use client";

import { useState } from "react";
import type { Project } from "@/lib/types";

const EXAMPLES = ["Hook mạnh hơn, gây tò mò", "Rút ngắn còn khoảng 15 giây", "Giọng văn hài hước hơn", "Cảnh 2 cận cảnh chi tiết hơn"];

export default function EditPanel({ project, onChange }: { project: Project; onChange: (p: Project) => void }) {
  const [instruction, setInstruction] = useState("");
  const [scenes, setScenes] = useState(project.script?.scenes ?? []);
  const [manual, setManual] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(body: unknown) {
    setBusy(true);
    setError("");
    const res = await fetch(`/api/projects/${project.id}/edit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error ?? `Lỗi ${res.status}`);
    else {
      onChange(data);
      setInstruction("");
    }
    setBusy(false);
  }

  const update = (i: number, key: "voiceover" | "visual_prompt", value: string) =>
    setScenes((s) => s.map((sc, j) => (j === i ? { ...sc, [key]: value } : sc)));

  return (
    <>
      <h2 style={{ marginTop: 24 }}>Sửa video</h2>
      <p className="hint">Chỉ những cảnh đổi hình ảnh mới phải tạo lại clip; cảnh giữ nguyên được dùng lại, không tốn phí.</p>
      <textarea
        value={instruction}
        onChange={(e) => setInstruction(e.target.value)}
        placeholder="Mô tả thay đổi, ví dụ: hook mạnh hơn, bỏ cảnh 3..."
      />
      <div className="row" style={{ marginTop: 8 }}>
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            className="secondary"
            style={{ padding: "4px 10px", fontSize: 13 }}
            onClick={() => setInstruction(ex)}
          >
            {ex}
          </button>
        ))}
      </div>
      <div className="row">
        <button disabled={busy || instruction.trim().length < 2} onClick={() => submit({ instruction })}>
          {busy ? "Đang sửa..." : "Sửa bằng câu lệnh"}
        </button>
        <button className="secondary" type="button" onClick={() => setManual((m) => !m)}>
          {manual ? "Ẩn sửa tay" : "Sửa tay từng cảnh"}
        </button>
      </div>

      {manual && (
        <div style={{ marginTop: 12 }}>
          {scenes.map((sc, i) => (
            <div key={i} className="scene">
              <label>Cảnh {i + 1}: lời thoại</label>
              <textarea value={sc.voiceover} onChange={(e) => update(i, "voiceover", e.target.value)} style={{ minHeight: 60 }} />
              <label>Mô tả hình ảnh (tiếng Anh)</label>
              <textarea
                value={sc.visual_prompt}
                onChange={(e) => update(i, "visual_prompt", e.target.value)}
                style={{ minHeight: 50 }}
              />
            </div>
          ))}
          <div className="row">
            <button disabled={busy} onClick={() => submit({ scenes })}>
              Lưu và tạo lại
            </button>
          </div>
        </div>
      )}
      {error && <p className="error">{error}</p>}
    </>
  );
}
