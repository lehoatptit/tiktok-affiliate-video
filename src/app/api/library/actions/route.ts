import fs from "node:fs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { paths } from "@/lib/config";
import { deleteProjectRow, getProject, updateProject } from "@/lib/db";

export const runtime = "nodejs";

const Body = z.object({ action: z.enum(["retry", "delete"]), ids: z.array(z.string().uuid()).min(1).max(200) });

/** Thao tác hàng loạt trong Thư viện: chạy lại video lỗi, hoặc xoá. */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  let affected = 0;
  for (const id of parsed.data.ids) {
    const p = getProject(id);
    if (!p) continue;
    const running = p.status !== "done" && p.status !== "failed";
    if (parsed.data.action === "retry") {
      if (running) continue;
      updateProject(id, { status: "queued", progress: "Đang chờ", error: null });
    } else {
      if (running && p.status !== "queued") continue;
      deleteProjectRow(id);
      fs.rmSync(paths.project(id), { recursive: true, force: true });
    }
    affected++;
  }
  return NextResponse.json({ affected });
}
