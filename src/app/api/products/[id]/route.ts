import { NextResponse } from "next/server";
import { deleteProduct } from "@/lib/products";

export const runtime = "nodejs";

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  deleteProduct(Number(id));
  return NextResponse.json({ ok: true });
}
