export type ProjectStatus =
  | "queued"
  | "scripting"
  | "generating_clips"
  | "voicing"
  | "composing"
  | "done"
  | "failed";

export interface Scene {
  /** Mô tả chuyển động/cảnh quay cho mô hình video (tiếng Anh cho kết quả tốt hơn). */
  visual_prompt: string;
  /** Lời thoại tiếng Việt đọc trong cảnh này. */
  voiceover: string;
  /** Chỉ số ảnh sản phẩm dùng làm khung đầu (0-based). */
  image_index: number;
}

export interface VideoScript {
  hook: string;
  scenes: Scene[];
  caption: string;
  hashtags: string[];
}

export interface Project {
  id: string;
  created_at: string;
  updated_at: string;
  product_name: string;
  product_info: string;
  prompt: string;
  images: string[];
  status: ProjectStatus;
  progress: string;
  error: string | null;
  script: VideoScript | null;
  output: string | null;
  style: string;
  camera: string;
  batch_id: string | null;
  variant: number;
  qc: QcReport | null;
  cost: CostReport | null;
  /** product: video bán hàng có kịch bản + giọng; prompt: một clip từ một dòng prompt. */
  kind: "product" | "prompt";
  character_id: string | null;
  /** Thời lượng clip cho video từ prompt (0 = theo cài đặt). */
  seconds: number;
}

export interface QcCheck {
  name: string;
  level: "pass" | "warn" | "fail";
  detail: string;
}

export interface QcReport {
  level: "pass" | "warn" | "fail";
  checks: QcCheck[];
}

/** Chi phí ước tính (USD), cộng dồn qua các lần tạo lại. */
export interface CostReport {
  claude: number;
  video: number;
  tts: number;
  total: number;
}
