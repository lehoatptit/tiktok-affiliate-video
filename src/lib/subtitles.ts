export interface Cue {
  start: number;
  end: number;
  text: string;
}

/** Chia lời thoại thành các dòng ngắn (tối đa ~7 từ) và phân bổ thời gian theo độ dài. */
export function buildCues(segments: { start: number; duration: number; text: string }[], maxWords = 7): Cue[] {
  const cues: Cue[] = [];
  for (const seg of segments) {
    const words = seg.text.trim().split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    const chunks: string[][] = [];
    let cur: string[] = [];
    for (const w of words) {
      cur.push(w);
      const endsSentence = /[.!?,;:…]$/.test(w);
      if (cur.length >= maxWords || (endsSentence && cur.length >= 3)) {
        chunks.push(cur);
        cur = [];
      }
    }
    if (cur.length) {
      // Gộp phần đuôi quá ngắn vào dòng trước cho dễ đọc.
      if (cur.length < 3 && chunks.length) chunks[chunks.length - 1].push(...cur);
      else chunks.push(cur);
    }
    const total = words.length;
    let t = seg.start;
    for (const c of chunks) {
      const d = (c.length / total) * seg.duration;
      cues.push({ start: t, end: t + d, text: c.join(" ") });
      t += d;
    }
  }
  return cues;
}

function assTime(sec: number): string {
  const cs = Math.max(0, Math.round(sec * 100));
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const s = Math.floor((cs % 6000) / 100);
  const c = cs % 100;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(c).padStart(2, "0")}`;
}

function escapeAss(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\{/g, "(").replace(/\}/g, ")").replace(/\n/g, "\\N");
}

export function toAss(cues: Cue[], font: string): string {
  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,${font},68,&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,5,2,2,80,80,520,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const lines = cues.map((c) => `Dialogue: 0,${assTime(c.start)},${assTime(c.end)},Default,,0,0,0,,${escapeAss(c.text)}`);
  return header + lines.join("\n") + "\n";
}
