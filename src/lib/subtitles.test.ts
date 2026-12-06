import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCues, toAss } from "./subtitles";
import { normalizeScript } from "./providers/script";

test("buildCues chia lời thoại và giữ đúng tổng thời gian", () => {
  const cues = buildCues([
    { start: 0, duration: 4, text: "Đừng lướt qua nếu bạn đang tìm bình giữ nhiệt tốt!" },
    { start: 5, duration: 2, text: "Bấm giỏ hàng nhé." },
  ]);
  assert.ok(cues.length >= 3);
  assert.equal(cues[0].start, 0);
  const firstSegEnd = cues.filter((c) => c.start < 5).at(-1)!.end;
  assert.ok(Math.abs(firstSegEnd - 4) < 1e-9);
  assert.equal(cues.at(-1)!.text, "Bấm giỏ hàng nhé.");
  for (const c of cues) assert.ok(c.text.split(" ").length <= 9);
});

test("toAss không để lọt ký tự điều khiển ASS", () => {
  const ass = toAss([{ start: 0, end: 1.5, text: "Giá {sốc} \\N" }], "Noto Sans");
  assert.match(ass, /Dialogue: 0,0:00:00\.00,0:00:01\.50,Default,,0,0,0,,Giá \(sốc\) \\\\N/);
});

test("normalizeScript sửa image_index sai và bỏ dấu # trong hashtag", () => {
  const s = normalizeScript(
    {
      hook: "h",
      caption: "c",
      hashtags: ["#review", "tiktok shop", ""],
      scenes: [
        { visual_prompt: "a", voiceover: "một", image_index: 5 },
        { visual_prompt: "b", voiceover: "  ", image_index: 0 },
        { visual_prompt: "c", voiceover: "hai", image_index: 1 },
      ],
    },
    2,
  );
  assert.deepEqual(s.hashtags, ["review", "tiktokshop"]);
  assert.equal(s.scenes.length, 2);
  assert.equal(s.scenes[0].image_index, 0);
  assert.equal(s.scenes[1].image_index, 1);
});
