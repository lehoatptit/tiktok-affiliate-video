import path from "node:path";
import { PassThrough, Readable } from "node:stream";
import { ZipArchive } from "archiver";
import { paths } from "@/lib/config";
import { getProject } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Tải ZIP các video đã chọn: /api/library/zip?ids=a,b,c */
export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").filter((s) => /^[0-9a-f-]{36}$/.test(s)).slice(0, 200);
  const done = ids.map(getProject).filter((p) => p && p.status === "done" && p.output);
  if (!done.length) return new Response("Không có video nào đã xong trong lựa chọn", { status: 404 });

  const zip = new ZipArchive({ zlib: { level: 0 } });
  const out = new PassThrough();
  zip.pipe(out);
  const captions: string[] = [];
  done.forEach((p, i) => {
    const name = `${String(i + 1).padStart(3, "0")}-${p!.id.slice(0, 8)}.mp4`;
    zip.file(path.join(paths.project(p!.id), p!.output!), { name });
    const cap = p!.script ? `${p!.script.caption}\n${p!.script.hashtags.map((h) => `#${h}`).join(" ")}` : p!.prompt;
    captions.push(`== ${name} ==\n${cap}\n`);
  });
  zip.append(captions.join("\n"), { name: "captions.txt" });
  void zip.finalize();
  return new Response(Readable.toWeb(out) as ReadableStream, {
    headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="videos-${done.length}.zip"` },
  });
}
