import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluate } from "./qc";
import { addCost, clipKey } from "./pipeline";
import { buildVisualPrompt } from "./presets";

test("evaluate: video tốt thì đạt, lỗi thì không đạt", () => {
  const good = evaluate(
    { duration: 22, meanVolume: -18, maxVolume: -2, blackSeconds: 0, freezeSeconds: 0 },
    { expectVoice: true },
  );
  assert.equal(good.level, "pass");
  const bad = evaluate(
    { duration: 22, meanVolume: null, maxVolume: null, blackSeconds: 3, freezeSeconds: 0 },
    { expectVoice: true },
  );
  assert.equal(bad.level, "fail");
  const short = evaluate({ duration: 8, meanVolume: -20, maxVolume: -3, blackSeconds: 0, freezeSeconds: 0 }, { expectVoice: true });
  assert.equal(short.level, "warn");
  const noVoice = evaluate({ duration: 20, meanVolume: null, maxVolume: null, blackSeconds: 0, freezeSeconds: 0 }, { expectVoice: false });
  assert.equal(noVoice.level, "pass");
  assert.ok(!noVoice.checks.some((c) => c.name === "Âm lượng"));
});

test("addCost cộng dồn và tính tổng", () => {
  const a = addCost(null, { claude: 0.01 });
  const b = addCost(a, { video: 0.5, tts: 0.002 });
  assert.deepEqual(b, { claude: 0.01, video: 0.5, tts: 0.002, total: 0.512 });
});

test("clipKey ổn định và đổi khi nội dung đổi", () => {
  assert.equal(clipKey(["fal", "a", "img.jpg"]), clipKey(["fal", "a", "img.jpg"]));
  assert.notEqual(clipKey(["fal", "a", "img.jpg"]), clipKey(["fal", "b", "img.jpg"]));
});

test("buildVisualPrompt ghép phong cách và máy quay", () => {
  const p = buildVisualPrompt("product on desk", "studio", "orbit");
  assert.match(p, /product on desk, clean studio/);
  assert.match(p, /orbit/);
  assert.match(p, /keep the product exactly/);
  assert.equal(buildVisualPrompt("x", "", ""), "x, keep the product exactly as in the reference image");
});
