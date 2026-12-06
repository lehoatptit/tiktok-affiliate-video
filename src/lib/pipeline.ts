import fs from "node:fs";
import path from "node:path";
import { config, ensureDir, paths } from "./config";
import { composeVideo, type SceneMedia } from "./compose";
import { getProject, updateProject } from "./db";
import { pickMusic } from "./music";
import { generateScript } from "./providers/script";
import { getTtsProvider } from "./providers/tts";
import { getVideoProvider } from "./providers/video";

/** Chạy toàn bộ luồng cho một dự án: kịch bản -> clip -> giọng đọc -> ghép video. */
export async function runPipeline(projectId: string): Promise<void> {
  const project = getProject(projectId);
  if (!project) throw new Error(`Không tìm thấy dự án ${projectId}`);
  const dir = paths.project(projectId);
  const work = ensureDir(path.join(dir, "work"));
  const imagePaths = project.images.map((f) => path.join(dir, f));

  try {
    let script = project.script;
    if (!script) {
      updateProject(projectId, { status: "scripting", progress: "Đang viết kịch bản" });
      script = await generateScript({
        productName: project.product_name,
        productInfo: project.product_info,
        prompt: project.prompt,
        imagePaths,
      });
      updateProject(projectId, { script });
    }

    const video = getVideoProvider();
    const scenes: SceneMedia[] = [];
    for (let i = 0; i < script.scenes.length; i++) {
      const sc = script.scenes[i];
      updateProject(projectId, {
        status: "generating_clips",
        progress: `Đang tạo clip ${i + 1}/${script.scenes.length} (${video.name})`,
      });
      const clipPath = path.join(work, `clip_${i}.mp4`);
      if (!fs.existsSync(clipPath)) {
        const tmp = `${clipPath}.part.mp4`;
        await video.generateClip({
          imagePath: imagePaths[sc.image_index] ?? imagePaths[0],
          prompt: sc.visual_prompt,
          seconds: config.clipSeconds,
          outPath: tmp,
        });
        fs.renameSync(tmp, clipPath);
      }
      scenes.push({ clipPath, voicePath: path.join(work, `voice_${i}.mp3`), text: sc.voiceover });
    }

    const tts = getTtsProvider();
    for (let i = 0; i < scenes.length; i++) {
      updateProject(projectId, { status: "voicing", progress: `Đang tạo giọng đọc ${i + 1}/${scenes.length} (${tts.name})` });
      await tts.synthesize(scenes[i].text, scenes[i].voicePath);
    }

    updateProject(projectId, { status: "composing", progress: "Đang ghép video, phụ đề và nhạc" });
    const outName = "final.mp4";
    const { duration } = await composeVideo({
      workDir: work,
      scenes,
      musicPath: pickMusic(),
      outPath: path.join(dir, outName),
    });
    updateProject(projectId, {
      status: "done",
      progress: `Hoàn tất, dài ${duration.toFixed(1)} giây`,
      output: outName,
      error: null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    updateProject(projectId, { status: "failed", error: message.slice(0, 2000), progress: "Lỗi" });
    throw err;
  }
}
