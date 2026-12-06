import fs from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { config } from "../config";
import type { VideoScript } from "../types";

const SceneSchema = z.object({
  visual_prompt: z.string(),
  voiceover: z.string(),
  image_index: z.number().int(),
});

export const ScriptSchema = z.object({
  hook: z.string(),
  scenes: z.array(SceneSchema),
  caption: z.string(),
  hashtags: z.array(z.string()),
});

const JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["hook", "scenes", "caption", "hashtags"],
  properties: {
    hook: { type: "string", description: "Câu mở đầu gây chú ý trong 3 giây đầu, tiếng Việt" },
    scenes: {
      type: "array",
      description: "3-5 cảnh, tổng lời thoại đọc trong 15-30 giây",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["visual_prompt", "voiceover", "image_index"],
        properties: {
          visual_prompt: {
            type: "string",
            description:
              "Mô tả chuyển động camera và cảnh bằng tiếng Anh cho mô hình image-to-video. Giữ nguyên hình dạng, màu sắc, logo của sản phẩm trong ảnh.",
          },
          voiceover: { type: "string", description: "Lời thoại tiếng Việt cho cảnh này" },
          image_index: { type: "integer", description: "Chỉ số ảnh sản phẩm (0-based) dùng làm khung đầu" },
        },
      },
    },
    caption: { type: "string", description: "Caption TikTok tiếng Việt, dưới 150 ký tự, có lời kêu gọi xem giỏ hàng" },
    hashtags: { type: "array", items: { type: "string" }, description: "4-6 hashtag, không có dấu #" },
  },
} as const;

const SYSTEM = `Bạn là người viết kịch bản video ngắn bán hàng affiliate trên TikTok Việt Nam.
Nguyên tắc:
- Chỉ nói về đặc điểm có trong thông tin sản phẩm hoặc nhìn thấy trong ảnh. Không bịa công dụng, số liệu, chứng nhận, giá khuyến mãi.
- Không hứa hẹn y tế, không so sánh hạ thấp thương hiệu khác.
- Giọng văn tự nhiên như người thật review, câu ngắn, dễ đọc thành tiếng.
- Câu đầu là hook mạnh; lời thoại của cảnh đầu tiên phải bắt đầu bằng đúng câu hook đó. Cảnh cuối kêu gọi bấm giỏ hàng.
- visual_prompt viết bằng tiếng Anh, mô tả chuyển động camera đơn giản (slow push-in, orbit, hand holding product...), giữ đúng sản phẩm trong ảnh.`;

function mediaType(file: string): "image/jpeg" | "image/png" | "image/webp" | "image/gif" {
  const ext = path.extname(file).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  return "image/jpeg";
}

export interface ScriptInput {
  productName: string;
  productInfo: string;
  prompt: string;
  imagePaths: string[];
}

export interface ClaudeUsage {
  input_tokens: number;
  output_tokens: number;
}

export function claudeCostUsd(u: ClaudeUsage): number {
  return (u.input_tokens * config.claudePriceIn + u.output_tokens * config.claudePriceOut) / 1_000_000;
}

async function callScriptModel(content: Anthropic.Beta.BetaContentBlockParam[], imageCount: number) {
  const client = new Anthropic({ apiKey: config.anthropicKey });
  const response = await client.beta.messages.create({
    model: config.anthropicModel,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: { type: "json_schema", schema: JSON_SCHEMA } },
    system: SYSTEM,
    messages: [{ role: "user", content }],
  });
  if (response.stop_reason === "refusal") {
    throw new Error("Claude từ chối viết kịch bản cho sản phẩm này. Hãy kiểm tra lại thông tin sản phẩm.");
  }
  if (response.stop_reason === "max_tokens") {
    throw new Error("Kịch bản bị cắt ngang do vượt giới hạn độ dài.");
  }
  const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  const script = normalizeScript(ScriptSchema.parse(JSON.parse(text)), imageCount);
  return {
    script,
    usage: { input_tokens: response.usage.input_tokens, output_tokens: response.usage.output_tokens },
  };
}

function imageBlocks(imagePaths: string[]) {
  return imagePaths.slice(0, 6).map((p) => ({
    type: "image" as const,
    source: { type: "base64" as const, media_type: mediaType(p), data: fs.readFileSync(p).toString("base64") },
  }));
}

export async function generateScript(
  input: ScriptInput & { variantHint?: string },
): Promise<{ script: VideoScript; usage: ClaudeUsage }> {
  if (!config.anthropicKey) return { script: mockScript(input), usage: { input_tokens: 0, output_tokens: 0 } };
  const images = imageBlocks(input.imagePaths);
  return callScriptModel(
    [
      ...images,
      {
        type: "text",
        text: `Sản phẩm: ${input.productName}
Thông tin sản phẩm: ${input.productInfo || "(không có)"}
Yêu cầu của người làm video: ${input.prompt || "(không có)"}
${input.variantHint ? `Phiên bản: ${input.variantHint}\n` : ""}Số ảnh sản phẩm: ${images.length} (image_index từ 0 đến ${Math.max(0, images.length - 1)})

Viết kịch bản video TikTok dọc 9:16.`,
      },
    ],
    images.length,
  );
}

/** Sửa kịch bản theo câu lệnh của người dùng, giữ nguyên những cảnh không cần đổi. */
export async function reviseScript(
  input: ScriptInput & { current: VideoScript; instruction: string },
): Promise<{ script: VideoScript; usage: ClaudeUsage }> {
  if (!config.anthropicKey) throw new Error("Cần ANTHROPIC_API_KEY để sửa video bằng câu lệnh");
  const images = imageBlocks(input.imagePaths);
  return callScriptModel(
    [
      ...images,
      {
        type: "text",
        text: `Sản phẩm: ${input.productName}
Thông tin sản phẩm: ${input.productInfo || "(không có)"}

Kịch bản hiện tại (JSON):
${JSON.stringify(input.current, null, 1)}

Yêu cầu sửa: ${input.instruction}

Trả về toàn bộ kịch bản sau khi sửa. Cảnh nào không liên quan đến yêu cầu thì giữ NGUYÊN VĂN visual_prompt, voiceover và image_index để không phải tạo lại.`,
      },
    ],
    images.length,
  );
}

export function normalizeScript(script: VideoScript, imageCount: number): VideoScript {
  const n = Math.max(1, imageCount);
  return {
    ...script,
    scenes: script.scenes
      .filter((s) => s.voiceover.trim())
      .map((s, i) => ({
        ...s,
        image_index: Number.isInteger(s.image_index) && s.image_index >= 0 && s.image_index < n ? s.image_index : i % n,
      })),
    hashtags: script.hashtags.map((h) => h.replace(/^#/, "").replace(/\s+/g, "")).filter(Boolean),
  };
}

/** Kịch bản mẫu khi chưa cấu hình ANTHROPIC_API_KEY, để chạy thử toàn bộ luồng. */
function mockScript(input: ScriptInput): VideoScript {
  const name = input.productName;
  const n = Math.max(1, input.imagePaths.length);
  return normalizeScript(
    {
      hook: `Đừng lướt qua nếu bạn đang tìm ${name}!`,
      scenes: [
        { visual_prompt: "Slow push-in on the product, soft studio light", voiceover: `Đừng lướt qua nếu bạn đang tìm ${name}!`, image_index: 0 },
        { visual_prompt: "Gentle orbit around the product showing details", voiceover: "Thiết kế gọn, chất liệu chắc chắn, dùng hằng ngày rất tiện.", image_index: 1 % n },
        { visual_prompt: "Hand picks up the product, natural daylight", voiceover: `Bấm vào giỏ hàng bên dưới để xem giá ${name} hôm nay nhé.`, image_index: 2 % n },
      ],
      caption: `${name} đáng thử, xem giỏ hàng nhé!`,
      hashtags: ["review", "tiktokshop", "xuhuong", "muasam"],
    },
    n,
  );
}
