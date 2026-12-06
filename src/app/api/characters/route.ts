import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ensureDir, paths } from "@/lib/config";
import { createCharacter, listCharacters } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EXT: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };

export async function GET() {
  return NextResponse.json(listCharacters());
}

export async function POST(req: Request) {
  const form = await req.formData();
  const name = String(form.get("name") ?? "").trim();
  const description = String(form.get("description") ?? "").trim();
  const file = form.get("image");
  if (!name) return NextResponse.json({ error: "Cần tên nhân vật" }, { status: 400 });
  if (!(file instanceof File) || !EXT[file.type]) {
    return NextResponse.json({ error: "Cần ảnh chân dung JPG/PNG/WebP" }, { status: 400 });
  }
  if (file.size > 10 * 1024 * 1024) return NextResponse.json({ error: "Ảnh lớn hơn 10 MB" }, { status: 400 });
  const id = crypto.randomUUID();
  const image = `${id}${EXT[file.type]}`;
  fs.writeFileSync(path.join(ensureDir(paths.characters()), image), Buffer.from(await file.arrayBuffer()));
  return NextResponse.json(createCharacter({ id, name, description, image }), { status: 201 });
}
