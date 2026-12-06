import { NextResponse } from "next/server";
import { getProject, updateProject } from "@/lib/db";

export const runtime = "nodejs";

/**
 * Chạy lại dự án. Clip đã tạo được giữ lại để không tốn phí lần nữa.
 * Gửi {"rewrite_script": true} để viết lại kịch bản từ đầu.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const project = getProject(id);
  if (!project) return NextResponse.json({ error: "Không tìm thấy" }, { status: 404 });
  if (project.status !== "done" && project.status !== "failed") {
    return NextResponse.json({ error: "Dự án đang chạy" }, { status: 409 });
  }
  const body = (await req.json().catch(() => ({}))) as { rewrite_script?: boolean };
  updateProject(id, {
    status: "queued",
    progress: "Đang chờ",
    error: null,
    ...(body.rewrite_script ? { script: null } : {}),
  });
  return NextResponse.json(getProject(id));
}
