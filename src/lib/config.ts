import path from "node:path";
import fs from "node:fs";

function env(name: string, fallback = ""): string {
  const v = process.env[name];
  return v === undefined || v === "" ? fallback : v;
}

export const config = {
  dataDir: path.resolve(env("DATA_DIR", "./data")),
  anthropicKey: env("ANTHROPIC_API_KEY"),
  anthropicModel: env("ANTHROPIC_MODEL", "claude-opus-5-5"),
  videoProvider: env("VIDEO_PROVIDER", "slideshow") as "fal" | "slideshow",
  falKey: env("FAL_KEY"),
  falVideoModel: env("FAL_VIDEO_MODEL", "fal-ai/kling-video/o3/standard/image-to-video"),
  clipSeconds: Math.min(15, Math.max(3, Number(env("CLIP_SECONDS", "5")) || 5)),
  ttsProvider: env("TTS_PROVIDER", "silent") as "google" | "fpt" | "silent",
  googleTtsKey: env("GOOGLE_TTS_API_KEY"),
  googleTtsVoice: env("GOOGLE_TTS_VOICE", "vi-VN-Neural2-A"),
  fptTtsKey: env("FPT_TTS_API_KEY"),
  fptTtsVoice: env("FPT_TTS_VOICE", "banmai"),
  ttsSpeed: Number(env("TTS_SPEED", "1.0")) || 1,
  musicVolume: Number(env("MUSIC_VOLUME", "0.12")) || 0.12,
  subtitleFont: env("SUBTITLE_FONT", "Noto Sans"),
  workerConcurrency: Math.min(8, Math.max(1, Number(env("WORKER_CONCURRENCY", "2")) || 2)),
  // Giá dùng để ước tính chi phí (USD). Claude Opus 5.5: 4 USD / 20 USD mỗi triệu token vào / ra.
  claudePriceIn: Number(env("CLAUDE_PRICE_IN_PER_MTOK", "4")) || 0,
  claudePriceOut: Number(env("CLAUDE_PRICE_OUT_PER_MTOK", "20")) || 0,
  falPricePerSecond: Number(env("FAL_PRICE_PER_SECOND", "0")) || 0,
  ttsPricePerMChar: Number(env("TTS_PRICE_PER_MCHAR", "0")) || 0,
};

export const paths = {
  db: () => path.join(config.dataDir, "app.db"),
  music: () => path.join(config.dataDir, "music"),
  project: (id: string) => path.join(config.dataDir, "projects", id),
};

export function ensureDir(dir: string): string {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
