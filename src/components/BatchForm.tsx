"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CAMERAS, STYLES } from "@/lib/presets";
import PresetTiles from "./PresetTiles";
import Icon from "./Icon";

interface Char {
  id: string;
  name: string;
}

const EXAMPLE = `Cô gái cầm bình giữ nhiệt bước ra từ quán cà phê, nắng sớm, phố Hà Nội
Cận cảnh tay rót trà nóng từ bình giữ nhiệt, hơi nước bốc lên
Bình giữ nhiệt đặt trên bàn làm việc, ánh sáng cửa sổ, máy xoay chậm`;

export default function BatchForm({ characters, ready }: { characters: Char[]; ready: boolean }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [style, setStyle] = useState("");
  const [camera, setCamera] = useState("");
  const [seconds, setSeconds] = useState(5);
  const [copies, setCopies] = useState(1);
  const [character, setCharacter] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const total = lines.length * copies;

  async function run() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/prompts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompts: lines, style, camera, seconds, copies, character_id: character || null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Lỗi ${res.status}`);
      router.push(data.batch_id ? `/batches/${data.batch_id}` : `/projects/${data.ids[0]}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  return (
    <div className="grid-2" style={{ gridTemplateColumns: "minmax(0,1.5fr) minmax(300px,1fr)" }}>
      <div className="card">
        <div className="row">
          <h2 style={{ margin: 0 }}>Danh sách prompt</h2>
          <span className="spacer" />
          <button type="button" className="ghost" onClick={() => setText(EXAMPLE)}>
            Điền ví dụ
          </button>
        </div>
        <p className="hint">Mỗi dòng là một video. Mô tả cảnh, nhân vật, hành động, ánh sáng. Tối đa 100 video mỗi lần.</p>
        <textarea
          className="prompt-area"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={EXAMPLE}
          style={{ width: "100%" }}
        />
        <div className="row" style={{ marginTop: 8 }}>
          <span className="counter">
            {lines.length} dòng × {copies} bản = <b style={{ color: total > 100 ? "#ff8a8a" : "var(--text)" }}>{total} video</b>
          </span>
        </div>

        <h3 style={{ marginTop: 22 }}>Phong cách hình ảnh</h3>
        <PresetTiles list={STYLES} value={style} onChange={setStyle} swatch />
        <h3 style={{ marginTop: 22 }}>Chuyển động máy quay</h3>
        <PresetTiles list={CAMERAS} value={camera} onChange={setCamera} />
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="card">
          <h2>Thiết lập</h2>
          <label htmlFor="character">Nhân vật</label>
          <select id="character" value={character} onChange={(e) => setCharacter(e.target.value)} style={{ width: "100%" }}>
            <option value="">Không dùng nhân vật</option>
            {characters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <p className="hint">
            Ảnh nhân vật làm khung hình đầu để giữ cùng gương mặt. <a href="/characters">Quản lý nhân vật</a>
          </p>

          <label htmlFor="seconds">Thời lượng mỗi video: {seconds} giây</label>
          <input id="seconds" type="range" min={3} max={15} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} style={{ width: "100%" }} />

          <label>Số bản mỗi prompt</label>
          <div className="chips">
            {[1, 2, 3, 4, 5].map((n) => (
              <button type="button" key={n} className={`chip${copies === n ? " on" : ""}`} onClick={() => setCopies(n)}>
                {n}
              </button>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="summary">
            <div>
              <span>Số video</span>
              <b>{total}</b>
            </div>
            <div>
              <span>Tổng thời lượng</span>
              <b>{total * seconds} giây</b>
            </div>
            <div>
              <span>Chế độ</span>
              <b>{ready ? "AI tạo video (fal.ai)" : "Thử nghiệm (thẻ chữ)"}</b>
            </div>
          </div>
          <button
            type="button"
            className="big"
            style={{ width: "100%", marginTop: 14 }}
            disabled={busy || !total || total > 100}
            onClick={run}
          >
            <Icon name="bolt" size={18} /> {busy ? "Đang gửi..." : `Tạo & chạy ${total || ""} video`}
          </button>
          {error && <p className="error">{error}</p>}
        </div>
      </div>
    </div>
  );
}
