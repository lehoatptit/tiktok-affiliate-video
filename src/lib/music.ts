import fs from "node:fs";
import path from "node:path";
import { paths } from "./config";

const AUDIO_EXT = new Set([".mp3", ".m4a", ".aac", ".wav", ".ogg"]);

/** Chọn ngẫu nhiên một bản nhạc trong thư mục nhạc có bản quyền. Trả về null nếu trống. */
export function pickMusic(): string | null {
  const dir = paths.music();
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir).filter((f) => AUDIO_EXT.has(path.extname(f).toLowerCase()));
  if (!files.length) return null;
  return path.join(dir, files[Math.floor(Math.random() * files.length)]);
}
