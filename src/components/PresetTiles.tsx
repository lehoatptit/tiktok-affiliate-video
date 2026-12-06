"use client";

import type { Preset } from "@/lib/presets";

/** Màu minh họa cho từng phong cách (chỉ để chọn cho trực quan). */
const SWATCH: Record<string, string> = {
  "": "conic-gradient(from 90deg,#ff3d6e,#8b5cf6,#0ea5e9,#22c55e,#ff3d6e)",
  studio: "linear-gradient(135deg,#f5f5f5,#cfd4dc)",
  lifestyle: "linear-gradient(135deg,#f6d6a8,#b7835a)",
  ugc: "linear-gradient(135deg,#6b7280,#a3a3a3)",
  luxury: "linear-gradient(135deg,#111,#3b2f1a 60%,#c9a24a)",
  bright: "linear-gradient(135deg,#facc15,#f97316,#ec4899)",
  pastel: "linear-gradient(135deg,#fbcfe8,#c7d2fe,#bbf7d0)",
  outdoor: "linear-gradient(135deg,#fde68a,#f59e0b 50%,#65a30d)",
  office: "linear-gradient(135deg,#e5e7eb,#93c5fd)",
  kitchen: "linear-gradient(135deg,#fef3c7,#d6d3d1)",
  cinematic: "linear-gradient(135deg,#0f172a,#134e4a 60%,#f97316)",
};

export default function PresetTiles({
  list,
  value,
  onChange,
  swatch,
}: {
  list: Preset[];
  value: string;
  onChange: (id: string) => void;
  swatch?: boolean;
}) {
  return (
    <div className="tiles">
      {list.map((p) => (
        <button type="button" key={p.id} className={`tile${value === p.id ? " on" : ""}`} onClick={() => onChange(p.id)}>
          {swatch && <div className="sw" style={{ background: SWATCH[p.id] ?? "#2a3040" }} />}
          {p.label}
        </button>
      ))}
    </div>
  );
}
