import fs from "node:fs";
import path from "node:path";
import { fal } from "@fal-ai/client";
import { config } from "../config";
import { ffmpeg } from "../ffmpeg";

export interface ClipRequest {
  imagePath: string;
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
  async generateClip({ imagePath, seconds, outPath }) {
    const fps = 30;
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
    const bytes = fs.readFileSync(imagePath);
    const imageUrl = await fal.storage.upload(new Blob([bytes]));
    const result = await fal.subscribe(config.falVideoModel, {
      input: {
        image_url: imageUrl,
        prompt,
        duration: String(Math.round(seconds)),
        generate_audio: false,
      },
      logs: false,
    });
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
