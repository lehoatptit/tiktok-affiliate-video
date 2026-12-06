import fs from "node:fs";
import path from "node:path";
import { fal } from "@fal-ai/client";
import { config } from "../config";
import { ffmpeg } from "../ffmpeg";

export interface ClipRequest {
  /** Ảnh khung đầu; null = tạo video chỉ từ chữ. */
  imagePath: string | null;
  prompt: string;
  seconds: number;
  outPath: string;
}

export interface VideoProvider {
  name: string;
  generateClip(req: ClipRequest): Promise<string>;
}

/** Dựng clip từ ảnh tĩnh bằng hiệu ứng zoom chậm (Ken Burns). Miễn phí, không cần API. */
export const slideshowProvider: VideoProvider = {
  name: "slideshow",
  async generateClip({ imagePath, prompt, seconds, outPath }) {
    const fps = 30;
    if (!imagePath) {
      // Không có ảnh: tạo thẻ chữ nền chuyển màu để chạy thử luồng chữ -> video.
      const text = prompt.replace(/[\\:'%]/g, " ").slice(0, 90);
      const wrapped = text.replace(/(.{1,28})(\s|$)/g, "$1\n").trim();
      const txt = `${outPath}.txt`;
      fs.writeFileSync(txt, wrapped);
      await ffmpeg([
        "-f", "lavfi", "-i", `gradients=s=1080x1920:d=${seconds}:speed=0.02:c0=0x1e1b4b:c1=0x7c3aed:c2=0xdb2777:n=3`,
        "-vf", `drawtext=textfile='${txt}':fontcolor=white:fontsize=64:line_spacing=18:x=(w-text_w)/2:y=(h-text_h)/2:box=1:boxcolor=black@0.35:boxborderw=40,format=yuv420p`,
        "-t", String(seconds), "-r", String(fps),
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-an",
        outPath,
      ]);
      fs.rmSync(txt, { force: true });
      return outPath;
    }
    const frames = Math.round(seconds * fps);
    await ffmpeg([
      "-loop", "1", "-i", imagePath,
      "-vf",
      [
        // Nền mờ lấp đầy khung 9:16, ảnh sản phẩm giữ nguyên tỷ lệ ở giữa.
        "split[a][b]",
        "[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=20:5[bg]",
        "[b]scale=1000:1700:force_original_aspect_ratio=decrease[fg]",
        "[bg][fg]overlay=(W-w)/2:(H-h)/2",
        `scale=2160:3840,zoompan=z='min(zoom+0.0008,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1080x1920:fps=${fps}`,
        "format=yuv420p",
      ].join(","),
      "-t", String(seconds),
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
      "-an",
      outPath,
    ]);
    return outPath;
  },
};

/** Tạo clip bằng mô hình image-to-video trên fal.ai (mặc định Kling). */
export const falProvider: VideoProvider = {
  name: "fal",
  async generateClip({ imagePath, prompt, seconds, outPath }) {
    if (!config.falKey) throw new Error("Thiếu FAL_KEY để tạo video bằng fal.ai");
    fal.config({ credentials: config.falKey });
    const duration = String(Math.round(seconds));
    let result;
    if (imagePath) {
      const imageUrl = await fal.storage.upload(new Blob([fs.readFileSync(imagePath)]));
      result = await fal.subscribe(config.falVideoModel, {
        input: { image_url: imageUrl, prompt, duration, generate_audio: false },
        logs: false,
      });
    } else {
      result = await fal.subscribe(config.falTextVideoModel, {
        input: { prompt, duration, aspect_ratio: "9:16", generate_audio: false },
        logs: false,
      });
    }
    const url = (result.data as { video?: { url?: string } })?.video?.url;
    if (!url) throw new Error(`fal.ai không trả về video: ${JSON.stringify(result.data).slice(0, 300)}`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Tải video từ fal.ai thất bại: HTTP ${res.status}`);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, Buffer.from(await res.arrayBuffer()));
    return outPath;
  },
};

export function getVideoProvider(): VideoProvider {
  return config.videoProvider === "fal" ? falProvider : slideshowProvider;
}
