import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { config } from "../config";
import { type Product, saveAiScore } from "../products";

const ResultSchema = z.object({
  products: z.array(
    z.object({
      id: z.number().int(),
      score: z.number(),
      reason: z.string(),
      video_angles: z.array(z.string()),
      risks: z.array(z.string()),
    }),
  ),
});

const JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["products"],
  properties: {
    products: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "score", "reason", "video_angles", "risks"],
        properties: {
          id: { type: "integer" },
          score: { type: "number", description: "0-100, mức đáng làm video affiliate" },
          reason: { type: "string", description: "1-2 câu tiếng Việt giải thích điểm, dựa trên số liệu" },
          video_angles: { type: "array", items: { type: "string" }, description: "2-3 góc làm video ngắn" },
          risks: {
            type: "array",
            items: { type: "string" },
            description: "Rủi ro: ngành hàng hạn chế, dễ quảng cáo sai sự thật, cạnh tranh cao, hoàn hàng... Rỗng nếu không có.",
          },
        },
      },
    },
  },
} as const;

const SYSTEM = `Bạn là chuyên gia chọn sản phẩm affiliate TikTok Shop Việt Nam.
Chấm điểm từng sản phẩm 0-100 theo mức đáng làm video ngắn bằng AI để kiếm hoa hồng:
- Hoa hồng mỗi đơn (giá x % hoa hồng) và nhu cầu thật (lượt bán 30 ngày, đà tăng 7 ngày).
- Có thể thể hiện tốt bằng video dựng từ ảnh sản phẩm (đồ gia dụng, phụ kiện, làm đẹp ngoài da thường tốt; dịch vụ, sản phẩm cần trải nghiệm thật khó hơn).
- Trừ điểm mạnh với thực phẩm chức năng, thuốc, sản phẩm y tế, mỹ phẩm hứa hẹn điều trị, hàng giả nhái, hàng cấm hoặc hạn chế trên TikTok Shop.
- Không bịa số liệu không có trong dữ liệu. Thiếu số liệu thì nói rõ và chấm thận trọng.
Trả về đúng mọi id được gửi.`;

/** Gửi tối đa 20 sản phẩm mỗi lần cho Claude chấm điểm, lưu kết quả vào DB. */
export async function analyzeProducts(products: Product[]): Promise<number> {
  if (!config.anthropicKey) throw new Error("Cần ANTHROPIC_API_KEY để AI phân tích sản phẩm");
  const client = new Anthropic({ apiKey: config.anthropicKey });
  let saved = 0;
  for (let i = 0; i < products.length; i += 20) {
    const batch = products.slice(i, i + 20);
    const data = batch.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category || null,
      price_vnd: p.price,
      commission_percent: p.commission_rate,
      commission_per_order_vnd: p.price && p.commission_rate ? Math.round((p.price * p.commission_rate) / 100) : null,
      sales_7d: p.sales_7d,
      sales_30d: p.sales_30d,
      rating: p.rating,
      notes: p.notes || null,
    }));
    const response = await client.beta.messages.create({
      model: config.anthropicModel,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: { type: "json_schema", schema: JSON_SCHEMA } },
      system: SYSTEM,
      messages: [{ role: "user", content: `Dữ liệu sản phẩm (JSON):\n${JSON.stringify(data, null, 1)}` }],
    });
    if (response.stop_reason === "refusal") throw new Error("Claude từ chối phân tích danh sách này");
    if (response.stop_reason === "max_tokens") throw new Error("Kết quả phân tích bị cắt ngang, hãy phân tích ít sản phẩm hơn");
    const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    const result = ResultSchema.parse(JSON.parse(text));
    const ids = new Set(batch.map((p) => p.id));
    for (const r of result.products) {
      if (!ids.has(r.id)) continue;
      saveAiScore(r.id, { score: r.score, reason: r.reason, angles: r.video_angles, risks: r.risks });
      saved++;
    }
  }
  return saved;
}
