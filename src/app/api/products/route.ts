import { NextResponse } from "next/server";
import { importProductsCsv, listProducts } from "@/lib/products";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(listProducts());
}

/** Nhập sản phẩm từ CSV: gửi file (field "file") hoặc văn bản (field "csv"). */
export async function POST(req: Request) {
  const form = await req.formData();
  const file = form.get("file");
  let text = String(form.get("csv") ?? "");
  if (file instanceof File && file.size > 0) {
    if (file.size > 5 * 1024 * 1024) return NextResponse.json({ error: "File CSV lớn hơn 5 MB" }, { status: 400 });
    text = await file.text();
  }
  if (!text.trim()) return NextResponse.json({ error: "Chưa có dữ liệu CSV" }, { status: 400 });
  try {
    return NextResponse.json(importProductsCsv(text));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
}
