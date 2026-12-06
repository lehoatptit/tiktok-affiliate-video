import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ensureDir, paths } from "@/lib/config";
import { createProject, listProjects } from "@/lib/db";
import { CAMERAS, STYLES } from "@/lib/presets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_IMAGES = 9;
const MAX_BYTES = 10 * 1024 * 1024;
const EXT: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };

export async function GET(req: Request) {
  const limit = Math.min(500, Math.max(1, Number(new URL(req.url).searchParams.get("limit")) || 50));
  return NextResponse.json(listProjects(limit));
}

export async function POST(req: Request) {
  const form = await req.formData();
  const productName = String(form.get("product_name") ?? "").trim();
  const productInfo = String(form.get("product_info") ?? "").trim();
  const prompt = String(form.get("prompt") ?? "").trim();
  const files = form.getAll("images").filter((f): f is File => f instanceof File && f.size > 0);

  if (!productName) return NextResponse.json({ error: "Cần nhập tên sản phẩm" }, { status: 400 });
  if (!files.length) return NextResponse.json({ error: "Cần ít nhất 1 ảnh sản phẩm" }, { status: 400 });
  if (files.length > MAX_IMAGES) return NextResponse.json({ error: `Tối đa ${MAX_IMAGES} ảnh` }, { status: 400 });
  for (const f of files) {
    if (!EXT[f.type]) return NextResponse.json({ error: `Ảnh ${f.name} không phải JPG/PNG/WebP` }, { status: 400 });
    if (f.size > MAX_BYTES) return NextResponse.json({ error: `Ảnh ${f.name} lớn hơn 10 MB` }, { status: 400 });
  }

  const style = String(form.get("style") ?? "");
  const camera = String(form.get("camera") ?? "");
  if (!STYLES.some((p) => p.id === style) || !CAMERAS.some((p) => p.id === camera)) {
    return NextResponse.json({ error: "Phong cách hoặc chuyển động không hợp lệ" }, { status: 400 });
  }
  const variants = Math.min(5, Math.max(1, Number(form.get("variants") ?? 1) || 1));
  const buffers = await Promise.all(files.map(async (f) => Buffer.from(await f.arrayBuffer())));
  const names = files.map((f, i) => `image_${i}${EXT[f.type]}`);
  const batchId = variants > 1 ? crypto.randomUUID() : null;

  const created = [];
  for (let v = 1; v <= variants; v++) {
    const id = crypto.randomUUID();
    const dir = ensureDir(paths.project(id));
    names.forEach((name, i) => fs.writeFileSync(path.join(dir, name), buffers[i]));
    created.push(
      createProject({
        id,
        product_name: productName,
        product_info: productInfo,
        prompt,
        images: names,
        style,
        camera,
        batch_id: batchId,
        variant: batchId ? v : 0,
      }),
    );
  }
  if (batchId) return NextResponse.json({ batch_id: batchId, projects: created }, { status: 201 });
  const project = created[0];
  return NextResponse.json(project, { status: 201 });
}
