import { getDb } from "./db";
import { parseCsv } from "./csv";

export interface Product {
  id: number;
  name: string;
  category: string;
  shop_name: string;
  product_url: string;
  price: number | null;
  commission_rate: number | null;
  sales_7d: number | null;
  sales_30d: number | null;
  rating: number | null;
  notes: string;
  base_score: number;
  ai_score: number | null;
  ai_reason: string | null;
  ai_angles: string[];
  ai_risks: string[];
  created_at: string;
  scored_at: string | null;
}

export function ensureProductTables(): void {
  getDb().exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT '',
      shop_name TEXT NOT NULL DEFAULT '',
      product_url TEXT NOT NULL DEFAULT '',
      price REAL,
      commission_rate REAL,
      sales_7d REAL,
      sales_30d REAL,
      rating REAL,
      notes TEXT NOT NULL DEFAULT '',
      base_score REAL NOT NULL DEFAULT 0,
      ai_score REAL,
      ai_reason TEXT,
      ai_angles TEXT NOT NULL DEFAULT '[]',
      ai_risks TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      scored_at TEXT
    );
  `);
}

/** Tên cột chấp nhận (tiếng Việt / tiếng Anh, không phân biệt hoa thường và dấu). */
const ALIASES: Record<string, string[]> = {
  name: ["name", "product", "product name", "ten", "ten san pham", "san pham"],
  category: ["category", "danh muc", "nganh hang", "loai"],
  shop_name: ["shop", "shop name", "ten shop", "cua hang", "nguoi ban"],
  product_url: ["url", "link", "product url", "link san pham", "duong dan"],
  price: ["price", "gia", "gia ban", "gia (vnd)", "gia vnd"],
  commission_rate: ["commission", "commission rate", "hoa hong", "ty le hoa hong", "% hoa hong", "hoa hong (%)"],
  sales_7d: ["sales 7d", "sold 7d", "ban 7 ngay", "da ban 7 ngay", "doanh so 7 ngay", "luot ban 7 ngay"],
  sales_30d: ["sales 30d", "sold 30d", "ban 30 ngay", "da ban 30 ngay", "doanh so 30 ngay", "luot ban 30 ngay", "da ban"],
  rating: ["rating", "danh gia", "sao", "diem danh gia"],
  notes: ["notes", "note", "ghi chu", "mo ta", "description"],
};

function normalizeHeader(h: string): string {
  return h
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[_\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Đọc số kiểu Việt Nam: "1.250.000", "12,5%", "1,2k", "3.4tr". */
export function parseNumber(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  let s = raw.trim().toLowerCase().replace(/[₫đ%\s]|vnd/g, "");
  if (!s) return null;
  let mult = 1;
  if (/(k|n|nghin)$/.test(s)) {
    mult = 1e3;
    s = s.replace(/(k|n|nghin)$/, "");
  } else if (/(m|tr|trieu)$/.test(s)) {
    mult = 1e6;
    s = s.replace(/(m|tr|trieu)$/, "");
  }
  // Dấu chấm/phẩy làm phân cách hàng nghìn khi theo sau là đúng 3 chữ số.
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, "");
  else s = s.replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n * mult : null;
}

export interface ImportResult {
  imported: number;
  skipped: number;
  unknownColumns: string[];
}

export function importProductsCsv(text: string): ImportResult {
  ensureProductTables();
  const rows = parseCsv(text);
  if (rows.length < 2) throw new Error("CSV cần có dòng tiêu đề và ít nhất 1 sản phẩm");
  const headers = rows[0].map(normalizeHeader);
  const colOf: Record<string, number> = {};
  const unknown: string[] = [];
  headers.forEach((h, i) => {
    const field = Object.keys(ALIASES).find((f) => ALIASES[f].includes(h));
    if (field && colOf[field] === undefined) colOf[field] = i;
    else if (!field) unknown.push(rows[0][i]);
  });
  if (colOf.name === undefined) throw new Error("Không tìm thấy cột tên sản phẩm (name / Tên sản phẩm)");

  const insert = getDb().prepare(
    `INSERT INTO products (name, category, shop_name, product_url, price, commission_rate, sales_7d, sales_30d, rating, notes, base_score, created_at)
     VALUES (@name, @category, @shop_name, @product_url, @price, @commission_rate, @sales_7d, @sales_30d, @rating, @notes, @base_score, @created_at)`,
  );
  let imported = 0;
  let skipped = 0;
  const get = (r: string[], f: string) => (colOf[f] === undefined ? undefined : r[colOf[f]]);
  const tx = getDb().transaction(() => {
    for (const r of rows.slice(1)) {
      const name = (get(r, "name") ?? "").trim();
      if (!name) {
        skipped++;
        continue;
      }
      let rate = parseNumber(get(r, "commission_rate"));
      if (rate !== null && rate > 0 && rate < 1) rate *= 100; // 0.12 -> 12%
      const p = {
        name,
        category: (get(r, "category") ?? "").trim(),
        shop_name: (get(r, "shop_name") ?? "").trim(),
        product_url: (get(r, "product_url") ?? "").trim(),
        price: parseNumber(get(r, "price")),
        commission_rate: rate,
        sales_7d: parseNumber(get(r, "sales_7d")),
        sales_30d: parseNumber(get(r, "sales_30d")),
        rating: parseNumber(get(r, "rating")),
        notes: (get(r, "notes") ?? "").trim(),
      };
      insert.run({ ...p, base_score: baseScore(p), created_at: new Date().toISOString() });
      imported++;
    }
  });
  tx();
  return { imported, skipped, unknownColumns: unknown };
}

/**
 * Điểm cơ bản 0-100, tính từ số liệu (không gọi AI):
 * - Hoa hồng mỗi đơn (giá x %): 35 điểm, bão hoà ở 60.000đ/đơn
 * - Nhu cầu (bán 30 ngày, thang log): 25 điểm, bão hoà ở 10.000 đơn
 * - Đà tăng (bán 7 ngày so với trung bình tuần của 30 ngày): 20 điểm
 * - Giá dễ chốt trên TikTok (100k-500k): 10 điểm
 * - Đánh giá: 10 điểm từ 4.0 sao trở lên
 */
export function baseScore(p: {
  price: number | null;
  commission_rate: number | null;
  sales_7d: number | null;
  sales_30d: number | null;
  rating: number | null;
}): number {
  let score = 0;
  if (p.price && p.commission_rate) {
    const perOrder = (p.price * p.commission_rate) / 100;
    score += 35 * Math.min(1, perOrder / 60_000);
  }
  if (p.sales_30d) score += 25 * Math.min(1, Math.log10(p.sales_30d + 1) / 4);
  if (p.sales_7d !== null && p.sales_30d) {
    const weeklyAvg = (p.sales_30d / 30) * 7;
    const growth = weeklyAvg > 0 ? p.sales_7d / weeklyAvg : 1;
    // growth 1 = đi ngang (10 điểm), 2 trở lên = tăng mạnh (20 điểm), 0 = 0 điểm.
    score += 20 * Math.min(1, growth / 2);
  } else score += 8;
  if (p.price) {
    if (p.price >= 100_000 && p.price <= 500_000) score += 10;
    else if (p.price >= 50_000 && p.price <= 1_000_000) score += 5;
  }
  if (p.rating) score += 10 * Math.max(0, Math.min(1, (p.rating - 4) / 1));
  return Math.round(score * 10) / 10;
}

type Row = Omit<Product, "ai_angles" | "ai_risks"> & { ai_angles: string; ai_risks: string };

function fromRow(r: Row): Product {
  return { ...r, ai_angles: JSON.parse(r.ai_angles), ai_risks: JSON.parse(r.ai_risks) };
}

/** Xếp theo điểm tổng: có điểm AI thì lấy trung bình với điểm cơ bản. */
export function listProducts(limit = 200): Product[] {
  ensureProductTables();
  const rows = getDb()
    .prepare(
      `SELECT * FROM products
       ORDER BY COALESCE((ai_score + base_score) / 2.0, base_score) DESC, id DESC LIMIT ?`,
    )
    .all(limit) as Row[];
  return rows.map(fromRow);
}

export function getProduct(id: number): Product | null {
  ensureProductTables();
  const r = getDb().prepare("SELECT * FROM products WHERE id = ?").get(id) as Row | undefined;
  return r ? fromRow(r) : null;
}

export function deleteProduct(id: number): void {
  ensureProductTables();
  getDb().prepare("DELETE FROM products WHERE id = ?").run(id);
}

export function saveAiScore(id: number, s: { score: number; reason: string; angles: string[]; risks: string[] }): void {
  getDb()
    .prepare("UPDATE products SET ai_score = ?, ai_reason = ?, ai_angles = ?, ai_risks = ?, scored_at = ? WHERE id = ?")
    .run(
      Math.max(0, Math.min(100, s.score)),
      s.reason,
      JSON.stringify(s.angles),
      JSON.stringify(s.risks),
      new Date().toISOString(),
      id,
    );
}

export function totalScore(p: Product): number {
  return p.ai_score === null ? p.base_score : Math.round(((p.ai_score + p.base_score) / 2) * 10) / 10;
}
