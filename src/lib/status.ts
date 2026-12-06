import type { ProjectStatus } from "./types";

export const STATUS_LABEL: Record<ProjectStatus, string> = {
  queued: "Đang chờ",
  scripting: "Viết kịch bản",
  generating_clips: "Tạo clip",
  voicing: "Tạo giọng đọc",
  composing: "Ghép video",
  done: "Xong",
  failed: "Lỗi",
};

export function statusClass(s: ProjectStatus): string {
  if (s === "done") return "done";
  if (s === "failed") return "failed";
  return "working";
}
