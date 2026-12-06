"use client";

import { useState } from "react";
import type { SettingDef } from "@/lib/settings";

interface UiValue {
  key: string;
  value: string;
  isSet: boolean;
  source: "db" | "env" | "";
}

export default function SettingsForm({ defs, initial }: { defs: SettingDef[]; initial: UiValue[] }) {
  const [vals, setVals] = useState<Record<string, string>>(Object.fromEntries(initial.map((v) => [v.key, v.value])));
  const [meta, setMeta] = useState(initial);
  // Chỉ gửi những ô đã sửa, để giá trị lấy từ .env không bị chép vào web.
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const edit = (key: string, value: string) => {
    setVals((v) => ({ ...v, [key]: value }));
    setDirty((d) => new Set(d).add(key));
  };
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const groups = [...new Set(defs.map((d) => d.group))];

  async function save() {
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(Object.fromEntries([...dirty].map((k) => [k, vals[k] ?? ""]))),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setMsg(data.error ?? `Lỗi ${res.status}`);
    setMeta(data);
    setDirty(new Set());
    setVals(Object.fromEntries((data as UiValue[]).map((v) => [v.key, v.value])));
    setMsg("Đã lưu. Video mới sẽ dùng cài đặt này ngay.");
  }

  async function clear(key: string) {
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ clear: [key] }),
    });
    if (res.ok) {
      const data = (await res.json()) as UiValue[];
      setMeta(data);
      setVals((v) => ({ ...v, [key]: data.find((d) => d.key === key)?.value ?? "" }));
    }
  }

  return (
    <>
      {groups.map((g) => (
        <div className="card settings-group" key={g}>
          <h2>{g}</h2>
          {defs
            .filter((d) => d.group === g)
            .map((d) => {
              const m = meta.find((x) => x.key === d.key);
              return (
                <div className="setting" key={d.key}>
                  <div>
                    <label htmlFor={d.key}>
                      {d.label}
                      {m?.source === "db" && <span className="src">đã lưu trong web</span>}
                      {m?.source === "env" && <span className="src">từ file .env</span>}
                    </label>
                    {d.help && <div className="hint">{d.help}</div>}
                  </div>
                  <div className="row" style={{ marginTop: 0, flexWrap: "nowrap" }}>
                    {d.type === "select" ? (
                      <select id={d.key} value={vals[d.key] || d.options?.[0]?.value || ""} onChange={(e) => edit(d.key, e.target.value)} style={{ flex: 1 }}>
                        {d.options?.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id={d.key}
                        type={d.type === "secret" ? "password" : d.type === "number" ? "number" : "text"}
                        step="any"
                        autoComplete="off"
                        placeholder={d.type === "secret" ? (m?.isSet ? "Đã đặt, nhập để thay" : "Dán key vào đây") : d.placeholder}
                        value={d.type === "secret" && vals[d.key]?.startsWith("••••") ? "" : (vals[d.key] ?? "")}
                        onChange={(e) => edit(d.key, e.target.value)}
                        style={{ flex: 1 }}
                      />
                    )}
                    {d.type === "secret" && m?.isSet && (
                      <span className="muted" style={{ whiteSpace: "nowrap", fontSize: 12 }}>
                        {m.value}
                      </span>
                    )}
                    {m?.source === "db" && (
                      <button type="button" className="ghost" title="Bỏ giá trị lưu trong web" onClick={() => clear(d.key)}>
                        Xoá
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      ))}
      <div className="selbar">
        <span className="muted">Key được mã hoá trước khi lưu. Giá trị trong web được ưu tiên hơn file .env.</span>
        <span className="spacer" />
        {msg && <span>{msg}</span>}
        <button type="button" disabled={busy || !dirty.size} onClick={save}>
          {busy ? "Đang lưu..." : "Lưu cài đặt"}
        </button>
      </div>
    </>
  );
}
