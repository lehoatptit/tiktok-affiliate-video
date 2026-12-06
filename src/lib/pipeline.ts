import fs from "node:fs";
import path from "node:path";
import { config, ensureDir, paths } from "./config";
import { composeVideo, type SceneMedia } from "./compose";
import { getProject, updateProject } from "./db";
import { pickMusic } from "./music";
import { buildVisualPrompt } from "./presets";
import { claudeCostUsd, generateScript } from "./providers/script";
import { getTtsProvider } from "./providers/tts";
import { getVideoProvider } from "./providers/video";
import { evaluate, measure } from "./qc";
import type { CostReport } from "./types";

export function addCost(prev: CostReport | null, add: Partial<Omit<CostReport, "total">>): CostReport {
  const c = { claude: prev?.claude ?? 0, video: prev?.video ?? 0, tts: prev?.tts ?? 0 };
  c.claude += add.claude ?? 0;
  c.video += add.video ?? 0;
  c.tts += add.tts ?? 0;
  const r = (n: number) => Math.round(n * 10000) / 10000;
  return { claude: r(c.claude), video: r(c.video), tts: r(c.tts), total: r(c.claude + c.video + c.tts) };
}

/** Tên file clip gắn với nội dung cảnh: đổi prompt/ảnh/phong cách thì tạo clip mới, giữ nguyên thì dùng lại. */
export function clipKey(parts: string[]): string {
  let h = 5381;
  for (const ch of parts.join("|")) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0;
  return h.toString(36);
}

/** Chạy toàn bộ luồng cho một dự án: kịch bản -> clip -> giọng đọc -> ghép video -> kiểm chất lượng. */
export async function runPipeline(projectId: string): Promise<void> {
  const project = getProject(projectId);
  if (!project) throw new Error(`Không tìm thấy dự án ${projectId}`);
  const dir = paths.project(projectId);
  const work = ensureDir(path.join(dir, "work"));
  const imagePaths = project.images.map((f) => path.join(dir, f));
  let cost = project.cost;

  try {
    let script = project.script;
    if (!script) {
      updateProject(projectId, { status: "scripting", progress: "Đang viết kịch bản" });
      const res = await generateScript({
        productName: project.product_name,
        productInfo: project.product_info,
        prompt: project.prompt,
        imagePaths,
        variantHint:
          project.batch_id && project.variant > 0
            ? `đây là phiên bản số ${project.variant} trong loạt video thử A/B; hãy dùng hook và góc tiếp cận khác hẳn các phiên bản khác`
            : undefined,
      });
      script = res.script;
      cost = addCost(cost, { claude: claudeCostUsd(res.usage) });
      updateProject(projectId, { script, cost });
    }

    const video = getVideoProvider();
    const scenes: SceneMedia[] = [];
    for (let i = 0; i < script.scenes.length; i++) {
      const sc = script.scenes[i];
      const imagePath = imagePaths[sc.image_index] ?? imagePaths[0];
      const prompt = buildVisualPrompt(sc.visual_prompt, project.style, project.camera);
      const clipPath = path.join(work, `clip_${clipKey([video.name, prompt, imagePath, String(config.clipSeconds)])}.mp4`);
      if (!fs.existsSync(clipPath)) {
        updateProject(projectId, {
          status: "generating_clips",
          progress: `Đang tạo clip ${i + 1}/${script.scenes.length} (${video.name})`,
        });
        const tmp = `${clipPath}.part.mp4`;
        await video.generateClip({ imagePath, prompt, seconds: config.clipSeconds, outPath: tmp });
        fs.renameSync(tmp, clipPath);
        if (video.name === "fal") {
          cost = addCost(cost, { video: config.clipSeconds * config.falPricePerSecond });
          updateProject(projectId, { cost });
        }
      }
      scenes.push({ clipPath, voicePath: path.join(work, `voice_${i}.mp3`), text: sc.voiceover });
    }

    const tts = getTtsProvider();
    for (let i = 0; i < scenes.length; i++) {
      updateProject(projectId, { status: "voicing", progress: `Đang tạo giọng đọc ${i + 1}/${scenes.length} (${tts.name})` });
      await tts.synthesize(scenes[i].text, scenes[i].voicePath);
      if (tts.name !== "silent") cost = addCost(cost, { tts: (scenes[i].text.length * config.ttsPricePerMChar) / 1_000_000 });
    }

    updateProject(projectId, { status: "composing", progress: "Đang ghép video, phụ đề và nhạc", cost });
    const outName = "final.mp4";
    const outPath = path.join(dir, outName);
    const { duration } = await composeVideo({ workDir: work, scenes, musicPath: pickMusic(), outPath });

    // Xoá clip cũ không còn dùng (sau khi sửa kịch bản) để đỡ tốn ổ đĩa.
    const keep = new Set(scenes.map((sc) => path.basename(sc.clipPath)));
    for (const f of fs.readdirSync(work)) {
      if (/^clip_.*\.mp4$/.test(f) && !keep.has(f)) fs.rmSync(path.join(work, f), { force: true });
    }

    updateProject(projectId, { progress: "Đang kiểm tra chất lượng" });
    let qc = null;
    try {
      qc = evaluate(await measure(outPath), { expectVoice: tts.name !== "silent" });
    } catch (e) {
      qc = { level: "warn" as const, checks: [{ name: "Kiểm tra", level: "warn" as const, detail: `Không chạy được: ${String(e).slice(0, 200)}` }] };
    }

    updateProject(projectId, {
      status: "done",
      progress: `Hoàn tất, dài ${duration.toFixed(1)} giây`,
      output: outName,
      error: null,
      qc,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    updateProject(projectId, { status: "failed", error: message.slice(0, 2000), progress: "Lỗi", cost });
    throw err;
  }
}
