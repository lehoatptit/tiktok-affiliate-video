import { decrypt, encrypt } from "./crypto";
import { getDb } from "./db";

export interface SettingDef {
  key: string;
  label: string;
  group: string;
  type: "secret" | "text" | "number" | "select";
  options?: { value: string; label: string }[];
  help?: string;
  placeholder?: string;
}

export const SETTING_DEFS: SettingDef[] = [
  { key: "ANTHROPIC_API_KEY", label: "Anthropic API key (Claude)", group: "Kịch bản & phân tích", type: "secret", help: "Viết kịch bản, sửa video bằng câu lệnh, chấm điểm sản phẩm. Lấy tại console.anthropic.com." },
  { key: "ANTHROPIC_MODEL", label: "Mô hình Claude", group: "Kịch bản & phân tích", type: "text", placeholder: "claude-opus-5-5" },

  {
    key: "VIDEO_PROVIDER",
    label: "Nguồn tạo video",
    group: "Tạo video",
    type: "select",
    options: [
      { value: "slideshow", label: "Thử nghiệm: dựng từ ảnh (miễn phí)" },
      { value: "fal", label: "AI video qua fal.ai (Kling...)" },
    ],
  },
  { key: "FAL_KEY", label: "fal.ai API key", group: "Tạo video", type: "secret", help: "Lấy tại fal.ai/dashboard/keys." },
  { key: "FAL_VIDEO_MODEL", label: "Mô hình ảnh → video", group: "Tạo video", type: "text", placeholder: "fal-ai/kling-video/o3/standard/image-to-video" },
  { key: "FAL_T2V_MODEL", label: "Mô hình chữ → video", group: "Tạo video", type: "text", placeholder: "fal-ai/kling-video/o3/standard/text-to-video" },
  { key: "CLIP_SECONDS", label: "Số giây mỗi clip (3-15)", group: "Tạo video", type: "number", placeholder: "5" },
  { key: "WORKER_CONCURRENCY", label: "Số video chạy song song (1-8)", group: "Tạo video", type: "number", placeholder: "2", help: "Khởi động lại worker để áp dụng." },

  {
    key: "TTS_PROVIDER",
    label: "Giọng đọc",
    group: "Giọng đọc & nhạc",
    type: "select",
    options: [
      { value: "silent", label: "Không giọng (thử nghiệm)" },
      { value: "google", label: "Google Cloud TTS" },
      { value: "fpt", label: "FPT.AI" },
    ],
  },
  { key: "GOOGLE_TTS_API_KEY", label: "Google TTS API key", group: "Giọng đọc & nhạc", type: "secret" },
  { key: "GOOGLE_TTS_VOICE", label: "Giọng Google", group: "Giọng đọc & nhạc", type: "text", placeholder: "vi-VN-Neural2-A" },
  { key: "FPT_TTS_API_KEY", label: "FPT.AI API key", group: "Giọng đọc & nhạc", type: "secret" },
  { key: "FPT_TTS_VOICE", label: "Giọng FPT", group: "Giọng đọc & nhạc", type: "text", placeholder: "banmai" },
  { key: "TTS_SPEED", label: "Tốc độ đọc (0.5-2)", group: "Giọng đọc & nhạc", type: "number", placeholder: "1.0" },
  { key: "MUSIC_VOLUME", label: "Âm lượng nhạc nền (0-1)", group: "Giọng đọc & nhạc", type: "number", placeholder: "0.12" },

  { key: "FAL_PRICE_PER_SECOND", label: "Giá video mỗi giây (USD)", group: "Chi phí", type: "number", placeholder: "0" },
  { key: "TTS_PRICE_PER_MCHAR", label: "Giá giọng đọc mỗi triệu ký tự (USD)", group: "Chi phí", type: "number", placeholder: "0" },
  { key: "CLAUDE_PRICE_IN_PER_MTOK", label: "Giá Claude mỗi triệu token vào (USD)", group: "Chi phí", type: "number", placeholder: "4" },
  { key: "CLAUDE_PRICE_OUT_PER_MTOK", label: "Giá Claude mỗi triệu token ra (USD)", group: "Chi phí", type: "number", placeholder: "20" },
];

const DEFS = new Map(SETTING_DEFS.map((d) => [d.key, d]));

let cache: Map<string, string> | null = null;
let cachedAt = 0;

function ensureTable() {
  getDb().exec("CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
}

function load(): Map<string, string> {
  if (cache && Date.now() - cachedAt < 3000) return cache;
  ensureTable();
  const rows = getDb().prepare("SELECT key, value FROM settings").all() as { key: string; value: string }[];
  const m = new Map<string, string>();
  for (const r of rows) {
    try {
      m.set(r.key, DEFS.get(r.key)?.type === "secret" ? decrypt(r.value) : r.value);
    } catch {
      // APP_SECRET đổi hoặc thiếu: bỏ qua giá trị không giải mã được.
    }
  }
  cache = m;
  cachedAt = Date.now();
  return m;
}

export function readSetting(name: string): string | undefined {
  if (!DEFS.has(name)) return undefined;
  try {
    return load().get(name);
  } catch {
    return undefined;
  }
}

/** Ghi cài đặt. Chuỗi rỗng = xoá (quay về giá trị trong .env). Key bí mật được mã hoá. */
export function saveSettings(values: Record<string, string>): void {
  ensureTable();
  const d = getDb();
  const upsert = d.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value");
  const del = d.prepare("DELETE FROM settings WHERE key = ?");
  d.transaction(() => {
    for (const [k, raw] of Object.entries(values)) {
      const def = DEFS.get(k);
      if (!def) continue;
      const v = raw.trim();
      if (!v) del.run(k);
      else upsert.run(k, def.type === "secret" ? encrypt(v) : v);
    }
  })();
  cache = null;
}

/** Giá trị hiển thị trên trang Cài đặt: key bí mật chỉ hiện 4 ký tự cuối. */
export function settingsForUi(): { key: string; value: string; isSet: boolean; source: "db" | "env" | "" }[] {
  const db = load();
  return SETTING_DEFS.map((d) => {
    const fromDb = db.get(d.key);
    const fromEnv = process.env[d.key];
    const v = fromDb ?? fromEnv ?? "";
    const source = fromDb ? "db" : fromEnv ? "env" : "";
    return {
      key: d.key,
      value: d.type === "secret" ? (v ? `••••${v.slice(-4)}` : "") : v,
      isSet: Boolean(v),
      source,
    };
  });
}
