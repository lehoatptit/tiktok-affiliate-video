import fs from "node:fs";
import { config } from "../config";
import { ffmpeg } from "../ffmpeg";

export interface TtsProvider {
  name: string;
  synthesize(text: string, outPath: string): Promise<string>;
}

/** Google Cloud Text-to-Speech, giọng vi-VN. */
export const googleTts: TtsProvider = {
  name: "google",
  async synthesize(text, outPath) {
    if (!config.googleTtsKey) throw new Error("Thiếu GOOGLE_TTS_API_KEY");
    const res = await fetch(
      `https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(config.googleTtsKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: { text },
          voice: { languageCode: "vi-VN", name: config.googleTtsVoice },
          audioConfig: { audioEncoding: "MP3", speakingRate: config.ttsSpeed },
        }),
      },
    );
    if (!res.ok) throw new Error(`Google TTS lỗi HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const data = (await res.json()) as { audioContent?: string };
    if (!data.audioContent) throw new Error("Google TTS không trả về âm thanh");
    fs.writeFileSync(outPath, Buffer.from(data.audioContent, "base64"));
    return outPath;
  },
};

/** FPT.AI Text-to-Speech v5. API trả về link file, file có sẵn sau vài giây. */
export const fptTts: TtsProvider = {
  name: "fpt",
  async synthesize(text, outPath) {
    if (!config.fptTtsKey) throw new Error("Thiếu FPT_TTS_API_KEY");
    // FPT nhận tốc độ từ -3 đến 3; quy đổi từ hệ số 0.5-2.0.
    const speed = Math.max(-3, Math.min(3, Math.round((config.ttsSpeed - 1) * 3)));
    const res = await fetch("https://api.fpt.ai/hmi/tts/v5", {
      method: "POST",
      headers: { "api-key": config.fptTtsKey, voice: config.fptTtsVoice, speed: String(speed) },
      body: text,
    });
    if (!res.ok) throw new Error(`FPT TTS lỗi HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const data = (await res.json()) as { async?: string; error?: number; message?: string };
    if (!data.async) throw new Error(`FPT TTS lỗi: ${data.message ?? JSON.stringify(data)}`);
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      const audio = await fetch(data.async);
      if (audio.ok) {
        const buf = Buffer.from(await audio.arrayBuffer());
        if (buf.length > 1000) {
          fs.writeFileSync(outPath, buf);
          return outPath;
        }
      }
    }
    throw new Error("FPT TTS: hết thời gian chờ file âm thanh");
  },
};

/** Không có giọng: tạo đoạn im lặng dài theo ước lượng tốc độ đọc (chế độ thử). */
export const silentTts: TtsProvider = {
  name: "silent",
  async synthesize(text, outPath) {
    const seconds = estimateSpeechSeconds(text);
    await ffmpeg(["-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-t", seconds.toFixed(2), "-q:a", "9", outPath]);
    return outPath;
  },
};

/** Ước lượng thời gian đọc tiếng Việt: khoảng 3 âm tiết/giây. */
export function estimateSpeechSeconds(text: string): number {
  const syllables = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1.5, syllables / 3 / config.ttsSpeed);
}

export function getTtsProvider(): TtsProvider {
  if (config.ttsProvider === "google") return googleTts;
  if (config.ttsProvider === "fpt") return fptTts;
  return silentTts;
}
