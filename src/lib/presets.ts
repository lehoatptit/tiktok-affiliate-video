export interface Preset {
  id: string;
  label: string;
  /** Đoạn mô tả tiếng Anh nối vào prompt gửi mô hình video. */
  prompt: string;
}

export const STYLES: Preset[] = [
  { id: "", label: "Tự động (AI chọn)", prompt: "" },
  { id: "studio", label: "Studio nền sạch", prompt: "clean studio product shot, soft diffused lighting, seamless background" },
  { id: "lifestyle", label: "Đời thường, ánh sáng tự nhiên", prompt: "lifestyle scene in a cozy Vietnamese home, natural window light" },
  { id: "ugc", label: "Kiểu người dùng tự quay (UGC)", prompt: "handheld smartphone footage, authentic user-generated content look" },
  { id: "luxury", label: "Sang trọng", prompt: "premium luxury commercial, dark elegant background, dramatic rim light" },
  { id: "bright", label: "Tươi sáng, rực rỡ", prompt: "bright vibrant colors, high key lighting, energetic commercial" },
  { id: "pastel", label: "Pastel nhẹ nhàng", prompt: "soft pastel color palette, dreamy gentle lighting" },
  { id: "outdoor", label: "Ngoài trời", prompt: "outdoor setting, golden hour sunlight, shallow depth of field" },
  { id: "office", label: "Văn phòng", prompt: "modern office desk setting, clean daylight" },
  { id: "kitchen", label: "Nhà bếp", prompt: "bright modern kitchen countertop setting" },
  { id: "cinematic", label: "Điện ảnh", prompt: "cinematic look, anamorphic, film grain, moody color grading" },
];

export const CAMERAS: Preset[] = [
  { id: "", label: "Tự động (AI chọn)", prompt: "" },
  { id: "push_in", label: "Tiến chậm vào sản phẩm", prompt: "slow push-in camera move" },
  { id: "pull_out", label: "Lùi ra toàn cảnh", prompt: "slow pull-out reveal camera move" },
  { id: "orbit", label: "Xoay quanh sản phẩm", prompt: "smooth 180-degree orbit around the product" },
  { id: "pan", label: "Lia ngang", prompt: "smooth horizontal pan" },
  { id: "tilt", label: "Lia dọc", prompt: "slow tilt up revealing the product" },
  { id: "handheld", label: "Cầm tay rung nhẹ", prompt: "subtle handheld camera shake" },
  { id: "macro", label: "Cận cảnh chi tiết", prompt: "macro close-up detail shot, rack focus" },
  { id: "static", label: "Máy đứng yên", prompt: "locked-off static camera, product subtly animated" },
];

export function presetPrompt(list: Preset[], id: string): string {
  return list.find((p) => p.id === id)?.prompt ?? "";
}

/** Ghép prompt cảnh với phong cách và chuyển động máy quay đã chọn. */
export function buildVisualPrompt(scenePrompt: string, style: string, camera: string, keepProduct = true): string {
  return [
    scenePrompt,
    presetPrompt(STYLES, style),
    presetPrompt(CAMERAS, camera),
    keepProduct ? "keep the product exactly as in the reference image" : "",
  ]
    .filter(Boolean)
    .join(", ");
}
