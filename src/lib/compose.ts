import fs from "node:fs";
import path from "node:path";
import { config } from "./config";
import { ffmpeg, probeDuration } from "./ffmpeg";
import { buildCues, toAss } from "./subtitles";

export interface SceneMedia {
  clipPath: string;
  voicePath: string;
  text: string;
}

const W = 1080;
const H = 1920;
const FPS = 30;

/**
 * Ghép các cảnh thành video 9:16 hoàn chỉnh:
 * mỗi cảnh dài bằng lời thoại (+ khoảng nghỉ), clip được kéo dài nếu ngắn hơn,
 * phụ đề tiếng Việt in cứng, nhạc nền nhỏ dưới giọng đọc.
 */
export async function composeVideo(opts: {
  workDir: string;
  scenes: SceneMedia[];
  musicPath: string | null;
  outPath: string;
}): Promise<{ duration: number }> {
  const { workDir, scenes, musicPath, outPath } = opts;
  if (!scenes.length) throw new Error("Không có cảnh nào để ghép");

  const segments: { start: number; duration: number; text: string }[] = [];
  const sceneFiles: string[] = [];
  let t = 0;

  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    const voiceDur = await probeDuration(s.voicePath);
    const dur = Math.max(2, voiceDur + 0.35);
    const out = path.join(workDir, `scene_${i}.mp4`);
    await ffmpeg([
      "-i", s.clipPath,
      "-i", s.voicePath,
      "-filter_complex",
      [
        `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${FPS},setsar=1,` +
          `tpad=stop_mode=clone:stop_duration=${dur.toFixed(2)},trim=duration=${dur.toFixed(2)},setpts=PTS-STARTPTS,format=yuv420p[v]`,
        `[1:a]aresample=44100,aformat=channel_layouts=stereo,apad,atrim=duration=${dur.toFixed(2)},asetpts=PTS-STARTPTS[a]`,
      ].join(";"),
      "-map", "[v]", "-map", "[a]",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
      "-c:a", "aac", "-b:a", "160k",
      out,
    ]);
    sceneFiles.push(out);
    segments.push({ start: t, duration: voiceDur, text: s.text });
    t += dur;
  }
  const total = t;

  const listFile = path.join(workDir, "scenes.txt");
  fs.writeFileSync(listFile, sceneFiles.map((f) => `file '${path.basename(f)}'`).join("\n") + "\n");
  const joined = path.join(workDir, "joined.mp4");
  await ffmpeg(["-f", "concat", "-safe", "0", "-i", "scenes.txt", "-c", "copy", "joined.mp4"], { cwd: workDir });

  fs.writeFileSync(path.join(workDir, "subs.ass"), toAss(buildCues(segments), config.subtitleFont));

  const args = ["-i", path.basename(joined)];
  let filter = `[0:v]subtitles=subs.ass[v]`;
  let audioMap = "0:a";
  if (musicPath) {
    args.push("-stream_loop", "-1", "-i", musicPath);
    const fadeStart = Math.max(0, total - 1.5).toFixed(2);
    filter +=
      `;[1:a]aresample=44100,aformat=channel_layouts=stereo,volume=${config.musicVolume},` +
      `atrim=duration=${total.toFixed(2)},afade=t=out:st=${fadeStart}:d=1.5[m]` +
      `;[0:a][m]amix=inputs=2:duration=first:normalize=0[a]`;
    audioMap = "[a]";
  }
  args.push(
    "-filter_complex", filter,
    "-map", "[v]", "-map", audioMap,
    "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "160k",
    "-movflags", "+faststart",
    "-t", total.toFixed(2),
    path.resolve(outPath),
  );
  await ffmpeg(args, { cwd: workDir });
  return { duration: total };
}
