import path from "node:path";
import { PassThrough, Readable } from "node:stream";
import { ZipArchive } from "archiver";
import { paths } from "@/lib/config";
import { listBatch } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Tải tất cả video đã xong của một loạt dưới dạng ZIP, kèm file caption. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const done = listBatch(id).filter((p) => p.status === "done" && p.output);
  if (!done.length) return new Response("Chưa có video nào xong", { status: 404 });

  const zip = new ZipArchive({ zlib: { level: 0 } }); // MP4 đã nén sẵn
  const out = new PassThrough();
  zip.pipe(out);
  const captions: string[] = [];
  for (const p of done) {
    const name = `phien-ban-${p.variant}.mp4`;
    zip.file(path.join(paths.project(p.id), p.output!), { name });
    if (p.script) {
      captions.push(`== ${name} ==\n${p.script.caption}\n${p.script.hashtags.map((h) => `#${h}`).join(" ")}\n`);
    }
  }
  zip.append(captions.join("\n"), { name: "captions.txt" });
  void zip.finalize();

  const slug = done[0].product_name.normalize("NFD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "videos";
  return new Response(Readable.toWeb(out) as ReadableStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${slug}.zip"`,
    },
  });
}
