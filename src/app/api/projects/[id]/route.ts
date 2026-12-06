import { NextResponse } from "next/server";
import { getProject } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const project = getProject(id);
  if (!project) return NextResponse.json({ error: "Không tìm thấy" }, { status: 404 });
  return NextResponse.json(project);
}
