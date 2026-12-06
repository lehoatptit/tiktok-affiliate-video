import path from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";
import { paths } from "@/lib/config";
import { getProject, updateProject } from "@/lib/db";
import { addCost } from "@/lib/pipeline";
import { claudeCostUsd, normalizeScript, reviseScript } from "@/lib/providers/script";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const Body = z.union([
  z.object({ instruction: z.string().min(2).max(1000) }),
  z.object({
    scenes: z
      .array(z.object({ visual_prompt: z.string(), voiceover: z.string().min(1), image_index: z.number().int() }))
      .min(1)
      .max(10),
    caption: z.string().optional(),
  }),
]);

/**
 * Sửa video: bằng câu lệnh (Claude viết lại kịch bản) hoặc sửa tay từng cảnh.
 * Cảnh nào giữ nguyên prompt và ảnh thì clip cũ được dùng lại, chỉ cảnh đổi mới tốn phí tạo lại.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const project = getProject(id);
  if (!project) return NextResponse.json({ error: "Không tìm thấy" }, { status: 404 });
  if (project.status !== "done" && project.status !== "failed") {
    return NextResponse.json({ error: "Dự án đang chạy" }, { status: 409 });
  }
  if (!project.script) return NextResponse.json({ error: "Dự án chưa có kịch bản" }, { status: 409 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Dữ liệu sửa không hợp lệ" }, { status: 400 });

  try {
    if ("instruction" in parsed.data) {
      const { script, usage } = await reviseScript({
        productName: project.product_name,
        productInfo: project.product_info,
        prompt: project.prompt,
        imagePaths: project.images.map((f) => path.join(paths.project(id), f)),
        current: project.script,
        instruction: parsed.data.instruction,
      });
      updateProject(id, { script, cost: addCost(project.cost, { claude: claudeCostUsd(usage) }) });
    } else {
      const script = normalizeScript(
        {
          ...project.script,
          scenes: parsed.data.scenes,
          caption: parsed.data.caption ?? project.script.caption,
        },
        project.images.length,
      );
      updateProject(id, { script });
    }
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
  updateProject(id, { status: "queued", progress: "Đang chờ tạo lại", error: null, qc: null });
  return NextResponse.json(getProject(id));
}
