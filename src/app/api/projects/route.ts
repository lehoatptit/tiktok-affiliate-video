import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ensureDir, paths } from "@/lib/config";
import { createProject, listProjects } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_IMAGES = 9;
const MAX_BYTES = 10 * 1024 * 1024;
const EXT: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };

export async function GET() {
  return NextResponse.json(listProjects());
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

  const id = crypto.randomUUID();
  const dir = ensureDir(paths.project(id));
  const names: string[] = [];
  for (let i = 0; i < files.length; i++) {
    const name = `image_${i}${EXT[files[i].type]}`;
    fs.writeFileSync(path.join(dir, name), Buffer.from(await files[i].arrayBuffer()));
    names.push(name);
  }

  const project = createProject({ id, product_name: productName, product_info: productInfo, prompt, images: names });
  return NextResponse.json(project, { status: 201 });
}
