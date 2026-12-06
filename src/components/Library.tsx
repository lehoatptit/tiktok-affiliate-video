"use client";

import { useEffect, useMemo, useState } from "react";
import type { Project } from "@/lib/types";
import VideoCard from "./VideoCard";
import Icon from "./Icon";

type StatusFilter = "all" | "done" | "running" | "failed";
type QcFilter = "all" | "pass" | "warn" | "fail";
type KindFilter = "all" | "product" | "prompt";

const isRunning = (p: Project) => p.status !== "done" && p.status !== "failed";

export default function Library({ initial, initialStatus }: { initial: Project[]; initialStatus: StatusFilter }) {
  const [items, setItems] = useState(initial);
  const [status, setStatus] = useState<StatusFilter>(initialStatus);
  const [qc, setQc] = useState<QcFilter>("all");
  const [kind, setKind] = useState<KindFilter>("all");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState("");

  async function reload() {
    const res = await fetch("/api/projects?limit=500", { cache: "no-store" });
    if (res.ok) setItems(await res.json());
  }

  const anyRunning = items.some(isRunning);
  useEffect(() => {
    if (!anyRunning) return;
    const t = setInterval(reload, 4000);
    return () => clearInterval(t);
  }, [anyRunning]);

  const shown = useMemo(
    () =>
      items.filter((p) => {
        if (status === "done" && p.status !== "done") return false;
        if (status === "failed" && p.status !== "failed") return false;
        if (status === "running" && !isRunning(p)) return false;
        if (qc !== "all" && p.qc?.level !== qc) return false;
        if (kind !== "all" && p.kind !== kind) return false;
        if (q && !`${p.product_name} ${p.prompt}`.toLowerCase().includes(q.toLowerCase())) return false;
        return true;
      }),
    [items, status, qc, kind, q],
  );

  function toggle(id: string) {
    const next = new Set(sel);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSel(next);
  }

  async function act(action: "retry" | "delete") {
    if (action === "delete" && !window.confirm(`Xoá ${sel.size} video đã chọn? Không thể hoàn tác.`)) return;
    const res = await fetch("/api/library/actions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, ids: [...sel] }),
    });
    const data = await res.json();
    setMsg(res.ok ? `${action === "retry" ? "Đã chạy lại" : "Đã xoá"} ${data.affected} video` : data.error);
    setSel(new Set());
    await reload();
  }

  const chip = <T extends string>(cur: T, set: (v: T) => void, v: T, label: string, count?: number) => (
    <button type="button" key={v} className={`chip${cur === v ? " on" : ""}`} onClick={() => set(v)}>
      {label}
      {count !== undefined ? ` · ${count}` : ""}
    </button>
  );

  const selectedDone = items.filter((p) => sel.has(p.id) && p.status === "done").length;

  return (
    <>
      <div className="toolbar">
        <div className="chips">
          {chip(status, setStatus, "all", "Tất cả", items.length)}
          {chip(status, setStatus, "done", "Đã xong", items.filter((p) => p.status === "done").length)}
          {chip(status, setStatus, "running", "Đang chạy", items.filter(isRunning).length)}
          {chip(status, setStatus, "failed", "Lỗi", items.filter((p) => p.status === "failed").length)}
        </div>
        <div className="chips">
          {chip(qc, setQc, "all", "QC: mọi mức")}
          {chip(qc, setQc, "pass", "Đạt")}
          {chip(qc, setQc, "warn", "Cảnh báo")}
          {chip(qc, setQc, "fail", "Không đạt")}
        </div>
        <div className="chips">
          {chip(kind, setKind, "all", "Mọi loại")}
          {chip(kind, setKind, "product", "Bán hàng")}
          {chip(kind, setKind, "prompt", "Prompt")}
        </div>
        <span className="spacer" />
        <input type="search" placeholder="Tìm theo tên, prompt..." value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 220 }} />
      </div>

      <div className="row" style={{ marginTop: 0, marginBottom: 12 }}>
        <span className="muted">{shown.length} video</span>
        <button type="button" className="ghost" onClick={() => setSel(new Set(shown.map((p) => p.id)))}>
          Chọn tất cả đang hiện
        </button>
        {sel.size > 0 && (
          <button type="button" className="ghost" onClick={() => setSel(new Set())}>
            Bỏ chọn
          </button>
        )}
        {msg && <span className="muted">{msg}</span>}
      </div>

      {shown.length ? (
        <div className="vgrid">
          {shown.map((p) => (
            <VideoCard key={p.id} p={p} selected={sel.has(p.id)} onToggle={toggle} />
          ))}
        </div>
      ) : (
        <div className="card empty">
          <b>Không có video nào khớp bộ lọc</b>
        </div>
      )}

      {sel.size > 0 && (
        <div className="selbar">
          <b>Đã chọn {sel.size}</b>
          <span className="spacer" />
          <a
            className={`button${selectedDone ? "" : " secondary"}`}
            href={selectedDone ? `/api/library/zip?ids=${[...sel].join(",")}` : undefined}
            aria-disabled={!selectedDone}
          >
            <Icon name="download" size={16} /> Tải ZIP ({selectedDone})
          </a>
          <button type="button" className="secondary" onClick={() => act("retry")}>
            Chạy lại
          </button>
          <button type="button" className="danger" onClick={() => act("delete")}>
            Xoá
          </button>
        </div>
      )}
    </>
  );
}
