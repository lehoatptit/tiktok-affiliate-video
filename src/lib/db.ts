import Database from "better-sqlite3";
import crypto from "node:crypto";
import { config, ensureDir, paths } from "./config";
import type { Project, ProjectStatus, VideoScript } from "./types";

let db: Database.Database | null = null;

function getDb(): Database.Database {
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
  `);
  return db;
}

type Row = Omit<Project, "images" | "script"> & { images: string; script: string | null };

function fromRow(r: Row): Project {
  return {
    ...r,
    images: JSON.parse(r.images) as string[],
    script: r.script ? (JSON.parse(r.script) as VideoScript) : null,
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
}): Project {
  const id = input.id ?? crypto.randomUUID();
  const t = now();
  getDb()
    .prepare(
      `INSERT INTO projects (id, created_at, updated_at, product_name, product_info, prompt, images, status, script)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'queued', ?)`,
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
  }>,
): void {
  const sets: string[] = ["updated_at = @updated_at"];
  const params: Record<string, unknown> = { id, updated_at: now() };
  for (const [k, v] of Object.entries(patch)) {
    sets.push(`${k} = @${k}`);
    params[k] = k === "script" && v ? JSON.stringify(v) : v;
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
