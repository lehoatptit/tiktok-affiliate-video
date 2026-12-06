import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "tav-prod-"));
const { parseCsv } = await import("./csv");
const { parseNumber, baseScore, importProductsCsv, listProducts, saveAiScore, totalScore } = await import("./products");

test("parseCsv: ngoặc kép, dấu phẩy trong ô, chấm phẩy, BOM", () => {
  assert.deepEqual(parseCsv('﻿a,b\n"x, y","say ""hi"""\n'), [["a", "b"], ["x, y", 'say "hi"']]);
  assert.deepEqual(parseCsv("a;b\r\n1;2"), [["a", "b"], ["1", "2"]]);
});

test("parseNumber kiểu Việt Nam", () => {
  assert.equal(parseNumber("1.250.000"), 1250000);
  assert.equal(parseNumber("189,000đ"), 189000);
  assert.equal(parseNumber("12,5%"), 12.5);
  assert.equal(parseNumber("4.8"), 4.8);
  assert.equal(parseNumber("1,2k"), 1200);
  assert.equal(parseNumber("3.4tr"), 3400000);
  assert.equal(parseNumber(""), null);
  assert.equal(parseNumber("abc"), null);
});

test("baseScore ưu tiên hoa hồng cao, bán chạy, đang tăng", () => {
  const good = baseScore({ price: 300000, commission_rate: 20, sales_7d: 2000, sales_30d: 5000, rating: 4.8 });
  const weak = baseScore({ price: 30000, commission_rate: 3, sales_7d: 5, sales_30d: 100, rating: 4.0 });
  assert.ok(good > 80, `good=${good}`);
  assert.ok(weak < 35, `weak=${weak}`);
  assert.ok(good <= 100);
});

test("nhập CSV tiếng Việt, xếp hạng và điểm AI", () => {
  const csv = [
    "Tên sản phẩm;Danh mục;Giá;Hoa hồng (%);Bán 7 ngày;Bán 30 ngày;Đánh giá;Cột lạ",
    "Bình giữ nhiệt;Nhà cửa;189.000;15;820;2.100;4,8;x",
    "Ốp lưng;Phụ kiện;35.000;0,05;10;300;4.2;y",
    ";;;;;;;",
  ].join("\n");
  const r = importProductsCsv(csv);
  assert.equal(r.imported, 2);
  assert.deepEqual(r.unknownColumns, ["Cột lạ"]);
  const list = listProducts();
  assert.equal(list[0].name, "Bình giữ nhiệt");
  assert.equal(list[0].price, 189000);
  assert.equal(list[0].sales_30d, 2100);
  assert.equal(list[1].commission_rate, 5);
  saveAiScore(list[1].id, { score: 100, reason: "r", angles: ["a"], risks: [] });
  const again = listProducts().find((p) => p.id === list[1].id)!;
  assert.equal(totalScore(again), Math.round(((100 + again.base_score) / 2) * 10) / 10);
  assert.deepEqual(again.ai_angles, ["a"]);
});

test("CSV thiếu cột tên thì báo lỗi rõ ràng", () => {
  assert.throws(() => importProductsCsv("Giá,Hoa hồng\n1,2"), /cột tên sản phẩm/);
});
