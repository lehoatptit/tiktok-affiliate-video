import { spawn } from "node:child_process";
import { probeDuration } from "./ffmpeg";
import type { QcCheck, QcReport } from "./types";

function ffmpegStderr(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn("ffmpeg", ["-hide_banner", "-nostats", ...args], { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => (err += d));
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve(err) : reject(new Error(err.slice(-1000)))));
  });
}

export interface QcMetrics {
  duration: number;
  meanVolume: number | null;
  maxVolume: number | null;
  blackSeconds: number;
  freezeSeconds: number;
}

export async function measure(file: string): Promise<QcMetrics> {
  const duration = await probeDuration(file);
  const log = await ffmpegStderr([
    "-i", file,
    "-vf", "blackdetect=d=0.4:pix_th=0.10,freezedetect=n=-60dB:d=1.5",
    "-af", "volumedetect",
    "-f", "null", "-",
  ]);
  const num = (re: RegExp) => {
    const m = re.exec(log);
    return m ? parseFloat(m[1]) : null;
  };
  let blackSeconds = 0;
  for (const m of log.matchAll(/black_duration:\s*([\d.]+)/g)) blackSeconds += parseFloat(m[1]);
  let freezeSeconds = 0;
  for (const m of log.matchAll(/freeze_duration:\s*([\d.]+)/g)) freezeSeconds += parseFloat(m[1]);
  return {
    duration,
    meanVolume: num(/mean_volume:\s*(-?[\d.]+) dB/),
    maxVolume: num(/max_volume:\s*(-?[\d.]+) dB/),
    blackSeconds,
    freezeSeconds,
  };
}

/** Đánh giá theo ngưỡng phù hợp video TikTok bán hàng. */
export function evaluate(m: QcMetrics, opts: { expectVoice: boolean; minSeconds?: number }): QcReport {
  const checks: QcCheck[] = [];
  const d = m.duration;
  if (opts.minSeconds !== undefined) {
    checks.push({
      name: "Thời lượng",
      level: d < opts.minSeconds - 0.5 ? "fail" : "pass",
      detail: `${d.toFixed(1)} giây`,
    });
  } else {
    checks.push({
      name: "Thời lượng",
      level: d < 6 || d > 90 ? "fail" : d < 10 || d > 60 ? "warn" : "pass",
      detail: `${d.toFixed(1)} giây (nên 10-60 giây)`,
    });
  }
  if (opts.expectVoice) {
    const mv = m.meanVolume;
    checks.push({
      name: "Âm lượng",
      level: mv === null || mv < -40 ? "fail" : mv < -28 || (m.maxVolume ?? 0) > -0.1 ? "warn" : "pass",
      detail: mv === null ? "Không đo được âm thanh" : `Trung bình ${mv.toFixed(1)} dB, đỉnh ${m.maxVolume?.toFixed(1)} dB`,
    });
  }
  checks.push({
    name: "Khung đen",
    level: m.blackSeconds > 1.5 ? "fail" : m.blackSeconds > 0 ? "warn" : "pass",
    detail: m.blackSeconds ? `${m.blackSeconds.toFixed(1)} giây màn hình đen` : "Không có",
  });
  checks.push({
    name: "Đứng hình",
    level: m.freezeSeconds > d * 0.4 ? "fail" : m.freezeSeconds > 3 ? "warn" : "pass",
    detail: m.freezeSeconds ? `${m.freezeSeconds.toFixed(1)} giây hình đứng yên` : "Không có",
  });
  const level = checks.some((c) => c.level === "fail") ? "fail" : checks.some((c) => c.level === "warn") ? "warn" : "pass";
  return { level, checks };
}
