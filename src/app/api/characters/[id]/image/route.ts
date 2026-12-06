import fs from "node:fs";
import path from "node:path";
import { paths } from "@/lib/config";
import { getCharacter } from "@/lib/db";

export const runtime = "nodejs";

const TYPES: Record<string, string> = { ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const c = getCharacter(id);
  if (!c) return new Response("Không tìm thấy", { status: 404 });
  const file = path.join(paths.characters(), path.basename(c.image));
  if (!fs.existsSync(file)) return new Response("Không tìm thấy", { status: 404 });
  return new Response(fs.readFileSync(file), {
    headers: { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream", "Cache-Control": "private, max-age=3600" },
  });
}
