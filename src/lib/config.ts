import path from "node:path";
import fs from "node:fs";

/**
 * Cài đặt đọc theo thứ tự: giá trị lưu trên trang Cài đặt (DB) > biến môi trường (.env) > mặc định.
 * DB được nối vào qua registerSettingsSource để tránh vòng import.
 */
let settingsSource: ((name: string) => string | undefined) | null = null;

export function registerSettingsSource(fn: (name: string) => string | undefined): void {
  settingsSource = fn;
}

function env(name: string, fallback = ""): string {
  const fromDb = settingsSource?.(name);
  if (fromDb !== undefined && fromDb !== "") return fromDb;
  const v = process.env[name];
  return v === undefined || v === "" ? fallback : v;
}

const num = (name: string, fallback: number, min = -Infinity, max = Infinity) =>
  Math.min(max, Math.max(min, Number(env(name, String(fallback))) || fallback));

export const config = {
  // DATA_DIR chỉ đọc từ môi trường (DB nằm trong thư mục này).
  get dataDir() {
    return path.resolve(process.env.DATA_DIR || "./data");
  },
  get anthropicKey() {
    return env("ANTHROPIC_API_KEY");
  },
  get anthropicModel() {
    return env("ANTHROPIC_MODEL", "claude-opus-5-5");
  },
  get videoProvider() {
    return env("VIDEO_PROVIDER", "slideshow") as "fal" | "slideshow";
  },
  get falKey() {
    return env("FAL_KEY");
  },
  get falVideoModel() {
    return env("FAL_VIDEO_MODEL", "fal-ai/kling-video/o3/standard/image-to-video");
  },
  get falTextVideoModel() {
    return env("FAL_T2V_MODEL", "fal-ai/kling-video/o3/standard/text-to-video");
  },
  get clipSeconds() {
    return num("CLIP_SECONDS", 5, 3, 15);
  },
  get ttsProvider() {
    return env("TTS_PROVIDER", "silent") as "google" | "fpt" | "silent";
  },
  get googleTtsKey() {
    return env("GOOGLE_TTS_API_KEY");
  },
  get googleTtsVoice() {
    return env("GOOGLE_TTS_VOICE", "vi-VN-Neural2-A");
  },
  get fptTtsKey() {
    return env("FPT_TTS_API_KEY");
  },
  get fptTtsVoice() {
    return env("FPT_TTS_VOICE", "banmai");
  },
  get ttsSpeed() {
    return num("TTS_SPEED", 1, 0.5, 2);
  },
  get musicVolume() {
    return num("MUSIC_VOLUME", 0.12, 0, 1);
  },
  get subtitleFont() {
    return env("SUBTITLE_FONT", "Noto Sans");
  },
  get workerConcurrency() {
    return num("WORKER_CONCURRENCY", 2, 1, 8);
  },
  // Giá dùng để ước tính chi phí (USD). Claude Opus 5.5: 4 USD / 20 USD mỗi triệu token vào / ra.
  get claudePriceIn() {
    return num("CLAUDE_PRICE_IN_PER_MTOK", 4, 0);
  },
  get claudePriceOut() {
    return num("CLAUDE_PRICE_OUT_PER_MTOK", 20, 0);
  },
  get falPricePerSecond() {
    return num("FAL_PRICE_PER_SECOND", 0, 0);
  },
  get ttsPricePerMChar() {
    return num("TTS_PRICE_PER_MCHAR", 0, 0);
  },
};

export const paths = {
  db: () => path.join(config.dataDir, "app.db"),
  music: () => path.join(config.dataDir, "music"),
  project: (id: string) => path.join(config.dataDir, "projects", id),
  characters: () => path.join(config.dataDir, "characters"),
};

export function ensureDir(dir: string): string {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
