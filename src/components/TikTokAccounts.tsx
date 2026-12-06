"use client";

import { useState } from "react";
import type { TikTokAccount } from "@/lib/tiktok";

export default function TikTokAccounts({ initial }: { initial: TikTokAccount[] }) {
  const [accounts, setAccounts] = useState(initial);

  async function remove(openId: string) {
    if (!window.confirm("Ngắt kết nối tài khoản này?")) return;
    const res = await fetch(`/api/tiktok/accounts/${encodeURIComponent(openId)}`, { method: "DELETE" });
    if (res.ok) setAccounts((a) => a.filter((x) => x.open_id !== openId));
  }

  if (!accounts.length) return <p className="muted">Chưa kết nối tài khoản nào.</p>;
  return (
    <ul className="list">
      {accounts.map((a) => (
        <li key={a.open_id}>
          <div>
            <b>{a.display_name || a.open_id}</b>
            <div className="muted">Phiên hết hạn: {new Date(a.refresh_expires_at).toLocaleDateString("vi-VN")}</div>
          </div>
          <button className="secondary" onClick={() => remove(a.open_id)}>Ngắt kết nối</button>
        </li>
      ))}
    </ul>
  );
}
