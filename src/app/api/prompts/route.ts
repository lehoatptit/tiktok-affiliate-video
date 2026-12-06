import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDir, paths } from "@/lib/config";
import { createProject, getCharacter } from "@/lib/db";
import { CAMERAS, STYLES } from "@/lib/presets";

export const runtime = "nodejs";

const Body = z.object({
  prompts: z.array(z.string()).min(1).max(100),
  style: z.string().default(""),
  camera: z.string().default(""),
  seconds: z.number().int().min(3).max(15).default(5),
  character_id: z.string().nullable().default(null),
  copies: z.number().int().min(1).max(5).default(1),
});

/** Tạo hàng loạt: mỗi dòng prompt (x số bản) là một video. */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  const b = parsed.data;
  const prompts = b.prompts.map((p) => p.trim()).filter(Boolean);
  if (!prompts.length) return NextResponse.json({ error: "Nhập ít nhất một dòng prompt" }, { status: 400 });
  if (prompts.length * b.copies > 100) return NextResponse.json({ error: "Tối đa 100 video mỗi lần" }, { status: 400 });
  if (!STYLES.some((p) => p.id === b.style) || !CAMERAS.some((p) => p.id === b.camera)) {
    return NextResponse.json({ error: "Phong cách hoặc chuyển động không hợp lệ" }, { status: 400 });
  }
  if (b.character_id && !getCharacter(b.character_id)) {
    return NextResponse.json({ error: "Không tìm thấy nhân vật" }, { status: 400 });
  }

  const total = prompts.length * b.copies;
  const batchId = total > 1 ? crypto.randomUUID() : null;
  const ids: string[] = [];
  let variant = 0;
  for (const prompt of prompts) {
    for (let c = 0; c < b.copies; c++) {
      variant++;
      const id = crypto.randomUUID();
      ensureDir(paths.project(id));
      createProject({
        id,
        kind: "prompt",
        product_name: prompt.length > 70 ? `${prompt.slice(0, 70)}…` : prompt,
        product_info: "",
        prompt,
        images: [],
        style: b.style,
        camera: b.camera,
        seconds: b.seconds,
        character_id: b.character_id,
        batch_id: batchId,
        variant: batchId ? variant : 0,
      });
      ids.push(id);
    }
  }
  return NextResponse.json({ batch_id: batchId, ids }, { status: 201 });
}
