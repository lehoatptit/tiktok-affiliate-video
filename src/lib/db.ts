import Database from "better-sqlite3";
import crypto from "node:crypto";
import { config, ensureDir, paths, registerSettingsSource } from "./config";
import { readSetting } from "./settings";
import type { CostReport, Project, ProjectStatus, QcReport, VideoScript } from "./types";

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (db) return db;
  ensureDir(config.dataDir);
  db = new Database(paths.db());
  db.pragma("journal_mode = WAL");
  db.pragma("busy_timeout = 5000");
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      product_name TEXT NOT NULL,
      product_info TEXT NOT NULL DEFAULT '',
      prompt TEXT NOT NULL DEFAULT '',
      images TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL,
      progress TEXT NOT NULL DEFAULT '',
      error TEXT,
      script TEXT,
      output TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status, created_at);
    CREATE TABLE IF NOT EXISTS tiktok_accounts (
      open_id TEXT PRIMARY KEY,
      display_name TEXT NOT NULL DEFAULT '',
      avatar_url TEXT NOT NULL DEFAULT '',
      scope TEXT NOT NULL DEFAULT '',
      access_token TEXT NOT NULL,
      refresh_token TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      refresh_expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tiktok_uploads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id TEXT NOT NULL,
      open_id TEXT NOT NULL,
      publish_id TEXT,
      status TEXT NOT NULL,
      error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_uploads_project ON tiktok_uploads(project_id, created_at);
  `);
  migrate(db);
  registerSettingsSource(readSetting);
  return db;
}

/** Thêm cột mới cho DB cũ (SQLite không có ADD COLUMN IF NOT EXISTS). */
function migrate(d: Database.Database): void {
  const cols = new Set((d.prepare("PRAGMA table_info(projects)").all() as { name: string }[]).map((c) => c.name));
  const add: [string, string][] = [
    ["style", "TEXT NOT NULL DEFAULT ''"],
    ["camera", "TEXT NOT NULL DEFAULT ''"],
    ["batch_id", "TEXT"],
    ["variant", "INTEGER NOT NULL DEFAULT 0"],
    ["qc", "TEXT"],
    ["cost", "TEXT"],
    ["kind", "TEXT NOT NULL DEFAULT 'product'"],
    ["character_id", "TEXT"],
    ["seconds", "INTEGER NOT NULL DEFAULT 0"],
  ];
  for (const [name, def] of add) if (!cols.has(name)) d.exec(`ALTER TABLE projects ADD COLUMN ${name} ${def}`);
  d.exec("CREATE INDEX IF NOT EXISTS idx_projects_batch ON projects(batch_id)");
  d.exec(`CREATE TABLE IF NOT EXISTS characters (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    image TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`);
}

type Row = Omit<Project, "images" | "script" | "qc" | "cost"> & {
  images: string;
  script: string | null;
  qc: string | null;
  cost: string | null;
};

function fromRow(r: Row): Project {
  return {
    ...r,
    images: JSON.parse(r.images) as string[],
    script: r.script ? (JSON.parse(r.script) as VideoScript) : null,
    qc: r.qc ? (JSON.parse(r.qc) as QcReport) : null,
    cost: r.cost ? (JSON.parse(r.cost) as CostReport) : null,
  };
}

const now = () => new Date().toISOString();

export function createProject(input: {
  product_name: string;
  product_info: string;
  prompt: string;
  images: string[];
  script?: VideoScript | null;
  id?: string;
  style?: string;
  camera?: string;
  batch_id?: string | null;
  variant?: number;
  kind?: "product" | "prompt";
  character_id?: string | null;
  seconds?: number;
}): Project {
  const id = input.id ?? crypto.randomUUID();
  const t = now();
  getDb()
    .prepare(
      `INSERT INTO projects (id, created_at, updated_at, product_name, product_info, prompt, images, status, script, style, camera, batch_id, variant, kind, character_id, seconds)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'queued', ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      t,
      t,
      input.product_name,
      input.product_info,
      input.prompt,
      JSON.stringify(input.images),
      input.script ? JSON.stringify(input.script) : null,
      input.style ?? "",
      input.camera ?? "",
      input.batch_id ?? null,
      input.variant ?? 0,
      input.kind ?? "product",
      input.character_id ?? null,
      input.seconds ?? 0,
    );
  return getProject(id)!;
}

export function getProject(id: string): Project | null {
  const r = getDb().prepare("SELECT * FROM projects WHERE id = ?").get(id) as Row | undefined;
  return r ? fromRow(r) : null;
}

export function listProjects(limit = 50): Project[] {
  const rows = getDb()
    .prepare("SELECT * FROM projects ORDER BY created_at DESC LIMIT ?")
    .all(limit) as Row[];
  return rows.map(fromRow);
}

export function updateProject(
  id: string,
  patch: Partial<{
    status: ProjectStatus;
    progress: string;
    error: string | null;
    script: VideoScript | null;
    output: string | null;
    qc: QcReport | null;
    cost: CostReport | null;
  }>,
): void {
  const sets: string[] = ["updated_at = @updated_at"];
  const params: Record<string, unknown> = { id, updated_at: now() };
  for (const [k, v] of Object.entries(patch)) {
    sets.push(`${k} = @${k}`);
    params[k] = (k === "script" || k === "qc" || k === "cost") && v ? JSON.stringify(v) : v;
  }
  getDb().prepare(`UPDATE projects SET ${sets.join(", ")} WHERE id = @id`).run(params);
}

/** Lấy job tiếp theo trong hàng đợi một cách nguyên tử (an toàn khi chạy nhiều worker). */
export function claimNextProject(): Project | null {
  const d = getDb();
  const claim = d.transaction(() => {
    const r = d
      .prepare("SELECT id FROM projects WHERE status = 'queued' ORDER BY created_at LIMIT 1")
      .get() as { id: string } | undefined;
    if (!r) return null;
    d.prepare("UPDATE projects SET status = 'scripting', updated_at = ? WHERE id = ?").run(now(), r.id);
    return r.id;
  });
  const id = claim();
  return id ? getProject(id) : null;
}

/** Khi worker khởi động lại, đưa các job đang dở về hàng đợi. */
export function requeueStale(): number {
  const res = getDb()
    .prepare(
      `UPDATE projects SET status = 'queued', progress = 'Đã đưa lại vào hàng đợi sau khi worker khởi động lại'
       WHERE status IN ('scripting', 'generating_clips', 'voicing', 'composing')`,
    )
    .run();
  return res.changes;
}

export interface TikTokUpload {
  id: number;
  project_id: string;
  open_id: string;
  publish_id: string | null;
  status: string;
  error: string | null;
  created_at: string;
  updated_at: string;
}

export function createUpload(projectId: string, openId: string): number {
  const t = now();
  const r = getDb()
    .prepare("INSERT INTO tiktok_uploads (project_id, open_id, status, created_at, updated_at) VALUES (?, ?, 'UPLOADING', ?, ?)")
    .run(projectId, openId, t, t);
  return Number(r.lastInsertRowid);
}

export function updateUpload(id: number, patch: { publish_id?: string; status?: string; error?: string | null }): void {
  const sets = ["updated_at = @updated_at"];
  for (const k of Object.keys(patch)) sets.push(`${k} = @${k}`);
  getDb().prepare(`UPDATE tiktok_uploads SET ${sets.join(", ")} WHERE id = @id`).run({ id, updated_at: now(), ...patch });
}

export function listUploads(projectId: string): TikTokUpload[] {
  return getDb()
    .prepare("SELECT * FROM tiktok_uploads WHERE project_id = ? ORDER BY created_at DESC")
    .all(projectId) as TikTokUpload[];
}

export function listBatch(batchId: string): Project[] {
  const rows = getDb()
    .prepare("SELECT * FROM projects WHERE batch_id = ? ORDER BY variant")
    .all(batchId) as Row[];
  return rows.map(fromRow);
}

export function deleteProjectRow(id: string): void {
  getDb().prepare("DELETE FROM projects WHERE id = ?").run(id);
  getDb().prepare("DELETE FROM tiktok_uploads WHERE project_id = ?").run(id);
}

export interface Stats {
  total: number;
  done: number;
  running: number;
  failed: number;
  today: number;
  costMonth: number;
  qcFail: number;
}

export function getStats(): Stats {
  const d = getDb();
  const one = (sql: string, ...args: unknown[]) => (d.prepare(sql).get(...args) as { n: number | null }).n ?? 0;
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  return {
    total: one("SELECT COUNT(*) n FROM projects"),
    done: one("SELECT COUNT(*) n FROM projects WHERE status = 'done'"),
    running: one("SELECT COUNT(*) n FROM projects WHERE status NOT IN ('done', 'failed')"),
    failed: one("SELECT COUNT(*) n FROM projects WHERE status = 'failed'"),
    today: one("SELECT COUNT(*) n FROM projects WHERE created_at >= ?", dayStart.toISOString()),
    costMonth: one(
      "SELECT SUM(CAST(json_extract(cost, '$.total') AS REAL)) n FROM projects WHERE created_at >= ? AND cost IS NOT NULL",
      monthStart.toISOString(),
    ),
    qcFail: one("SELECT COUNT(*) n FROM projects WHERE json_extract(qc, '$.level') = 'fail'"),
  };
}

export interface Character {
  id: string;
  name: string;
  description: string;
  image: string;
  created_at: string;
}

export function createCharacter(c: Omit<Character, "created_at">): Character {
  getDb()
    .prepare("INSERT INTO characters (id, name, description, image, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(c.id, c.name, c.description, c.image, now());
  return getCharacter(c.id)!;
}

export function listCharacters(): Character[] {
  return getDb().prepare("SELECT * FROM characters ORDER BY name").all() as Character[];
}

export function getCharacter(id: string): Character | null {
  return (getDb().prepare("SELECT * FROM characters WHERE id = ?").get(id) as Character | undefined) ?? null;
}

export function deleteCharacterRow(id: string): void {
  getDb().prepare("DELETE FROM characters WHERE id = ?").run(id);
}
