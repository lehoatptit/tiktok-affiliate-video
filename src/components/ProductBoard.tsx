"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Product } from "@/lib/products";

const vnd = (n: number | null) => (n === null ? "—" : `${Math.round(n).toLocaleString("vi-VN")}đ`);
const num = (n: number | null) => (n === null ? "—" : Math.round(n).toLocaleString("vi-VN"));

function growth(p: Product): string {
  if (p.sales_7d === null || !p.sales_30d) return "—";
  const g = p.sales_7d / ((p.sales_30d / 30) * 7);
  return `${g >= 1 ? "+" : ""}${Math.round((g - 1) * 100)}%`;
}

export default function ProductBoard({ products }: { products: Product[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"" | "import" | "analyze">("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function onImport(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy("import");
    setError("");
    setMessage("");
    const res = await fetch("/api/products", { method: "POST", body: new FormData(form) });
    const data = await res.json();
    if (!res.ok) setError(data.error ?? `Lỗi ${res.status}`);
    else {
      setMessage(
        `Đã nhập ${data.imported} sản phẩm${data.skipped ? `, bỏ qua ${data.skipped} dòng trống tên` : ""}` +
          (data.unknownColumns.length ? `. Cột không dùng: ${data.unknownColumns.join(", ")}` : ""),
      );
      form.reset();
      router.refresh();
    }
    setBusy("");
  }

  async function analyze() {
    setBusy("analyze");
    setError("");
    setMessage("");
    const res = await fetch("/api/products/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    const data = await res.json();
    if (!res.ok) setError(data.error ?? `Lỗi ${res.status}`);
    else {
      setMessage(data.analyzed ? `AI đã phân tích ${data.analyzed} sản phẩm` : "Không còn sản phẩm nào chưa phân tích");
      router.refresh();
    }
    setBusy("");
  }

  async function remove(id: number) {
    await fetch(`/api/products/${id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <>
      <div className="grid">
        <form className="card" onSubmit={onImport}>
          <h2>Nhập sản phẩm</h2>
          <label htmlFor="file">File CSV</label>
          <input id="file" name="file" type="file" accept=".csv,text/csv,text/plain" />
          <label htmlFor="csv">Hoặc dán CSV</label>
          <textarea
            id="csv"
            name="csv"
            style={{ minHeight: 120, fontFamily: "monospace", fontSize: 13 }}
            placeholder={"Tên sản phẩm,Danh mục,Giá,Hoa hồng (%),Bán 7 ngày,Bán 30 ngày,Đánh giá,Link\nBình giữ nhiệt 500ml,Nhà cửa,189000,15,820,2100,4.8,https://..."}
          />
          <p className="hint">
            Lấy số liệu từ Affiliate Center trong app TikTok hoặc công cụ dữ liệu TikTok Shop, xuất ra CSV. Chỉ cột tên là bắt buộc.
          </p>
          <div className="row">
            <button type="submit" disabled={busy !== ""}>{busy === "import" ? "Đang nhập..." : "Nhập"}</button>
          </div>
        </form>

        <div className="card">
          <h2>Cách chấm điểm</h2>
          <p className="muted">
            <b>Điểm số liệu</b> (0-100) tính ngay từ hoa hồng mỗi đơn, lượt bán 30 ngày, đà tăng 7 ngày, mức giá và đánh giá.
            <br />
            <b>Điểm AI</b> (0-100) do Claude chấm thêm: sản phẩm có hợp làm video dựng từ ảnh không, có rủi ro chính sách không,
            kèm gợi ý góc làm video. Điểm tổng là trung bình hai điểm.
          </p>
          <div className="row">
            <button onClick={analyze} disabled={busy !== "" || products.length === 0}>
              {busy === "analyze" ? "AI đang phân tích..." : "AI phân tích sản phẩm mới"}
            </button>
          </div>
          {message && <p style={{ color: "#6ee7a0" }}>{message}</p>}
          {error && <p className="error">{error}</p>}
        </div>
      </div>

      <section className="card" style={{ marginTop: 24, overflowX: "auto" }}>
        <h2>Bảng xếp hạng ({products.length})</h2>
        {products.length === 0 ? (
          <p className="muted">Chưa có sản phẩm.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Sản phẩm</th>
                <th>Giá</th>
                <th>HH</th>
                <th>HH/đơn</th>
                <th>Bán 30 ngày</th>
                <th>Đà 7 ngày</th>
                <th>Điểm</th>
                <th>AI nhận xét</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {products.map((p, i) => {
                const total = p.ai_score === null ? p.base_score : Math.round(((p.ai_score + p.base_score) / 2) * 10) / 10;
                return (
                  <tr key={p.id}>
                    <td>{i + 1}</td>
                    <td>
                      {p.product_url ? <a href={p.product_url} target="_blank" rel="noreferrer">{p.name}</a> : p.name}
                      <div className="muted">{[p.category, p.shop_name].filter(Boolean).join(" · ")}</div>
                    </td>
                    <td>{vnd(p.price)}</td>
                    <td>{p.commission_rate === null ? "—" : `${p.commission_rate}%`}</td>
                    <td>{p.price && p.commission_rate ? vnd((p.price * p.commission_rate) / 100) : "—"}</td>
                    <td>{num(p.sales_30d)}</td>
                    <td>{growth(p)}</td>
                    <td>
                      <b>{total}</b>
                      <div className="muted">số liệu {p.base_score}{p.ai_score !== null ? ` · AI ${p.ai_score}` : ""}</div>
                    </td>
                    <td style={{ minWidth: 260 }}>
                      {p.ai_reason ?? <span className="muted">Chưa phân tích</span>}
                      {p.ai_angles.length > 0 && <div className="muted">Góc video: {p.ai_angles.join("; ")}</div>}
                      {p.ai_risks.length > 0 && <div className="error">Rủi ro: {p.ai_risks.join("; ")}</div>}
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <a className="button" href={`/create?product=${p.id}`}>Tạo video</a>{" "}
                      <button className="secondary" onClick={() => remove(p.id)}>Xoá</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
