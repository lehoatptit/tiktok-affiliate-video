import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { paths } from "@/lib/config";
import { deleteCharacterRow, getCharacter } from "@/lib/db";

export const runtime = "nodejs";

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const c = getCharacter(id);
  if (!c) return NextResponse.json({ error: "Không tìm thấy" }, { status: 404 });
  deleteCharacterRow(id);
  fs.rmSync(path.join(paths.characters(), path.basename(c.image)), { force: true });
  return NextResponse.json({ ok: true });
}
