import path from "node:path";
import { NextResponse } from "next/server";
import { paths } from "@/lib/config";
import { createUpload, getProject, listUploads, updateUpload } from "@/lib/db";
import { fetchPublishStatus, listAccounts, uploadDraft } from "@/lib/tiktok";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FINAL = new Set(["PUBLISH_COMPLETE", "FAILED", "ERROR"]);

/** Danh sách lần gửi lên TikTok, cập nhật trạng thái các lần chưa xong. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  for (const u of listUploads(id)) {
    if (!u.publish_id || FINAL.has(u.status)) continue;
    try {
      const s = await fetchPublishStatus(u.open_id, u.publish_id);
      updateUpload(u.id, { status: s.status, error: s.fail_reason ?? null });
    } catch {
      // Giữ trạng thái cũ nếu không hỏi được TikTok; lần sau thử lại.
    }
  }
  return NextResponse.json(listUploads(id));
}

/** Gửi video đã tạo lên hộp thư TikTok dạng nháp. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const project = getProject(id);
  if (!project) return NextResponse.json({ error: "Không tìm thấy" }, { status: 404 });
  if (project.status !== "done" || !project.output) {
    return NextResponse.json({ error: "Video chưa tạo xong" }, { status: 409 });
  }
  const { open_id } = (await req.json().catch(() => ({}))) as { open_id?: string };
  if (!open_id || !listAccounts().some((a) => a.open_id === open_id)) {
    return NextResponse.json({ error: "Chọn một tài khoản TikTok đã kết nối" }, { status: 400 });
  }

  const uploadId = createUpload(id, open_id);
  try {
    const publishId = await uploadDraft(open_id, path.join(paths.project(id), project.output));
    updateUpload(uploadId, { publish_id: publishId, status: "SENT" });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    updateUpload(uploadId, { status: "ERROR", error: message.slice(0, 1000) });
    return NextResponse.json({ error: message, uploads: listUploads(id) }, { status: 502 });
  }
  return NextResponse.json({ uploads: listUploads(id) });
}
