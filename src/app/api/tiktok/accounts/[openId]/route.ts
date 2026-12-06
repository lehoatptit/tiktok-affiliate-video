import { NextResponse } from "next/server";
import { removeAccount } from "@/lib/tiktok";

export const runtime = "nodejs";

export async function DELETE(_req: Request, ctx: { params: Promise<{ openId: string }> }) {
  const { openId } = await ctx.params;
  removeAccount(openId);
  return NextResponse.json({ ok: true });
}
