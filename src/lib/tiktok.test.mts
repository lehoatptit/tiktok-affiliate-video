import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tav-test-"));
process.env.DATA_DIR = tmp;
process.env.APP_SECRET = "test-secret-1234567890";
process.env.TIKTOK_CLIENT_KEY = "ck";
process.env.TIKTOK_CLIENT_SECRET = "cs";
process.env.PUBLIC_URL = "https://example.com/";

const { planChunks, authorizeUrl, connectAccount, uploadDraft, listAccounts, getAccessToken } = await import("./tiktok");
const { encrypt, decrypt } = await import("./crypto");

test("planChunks: file nhỏ gửi một lần, file lớn chia khúc và khúc cuối gánh phần dư", () => {
  assert.deepEqual(planChunks(3_000_000), { chunkSize: 3_000_000, count: 1, ranges: [[0, 2_999_999]] });
  const MB = 1024 * 1024;
  const big = planChunks(95 * MB + 123);
  assert.equal(big.count, 9);
  assert.deepEqual(big.ranges[0], [0, 10 * MB - 1]);
  assert.deepEqual(big.ranges.at(-1), [80 * MB, 95 * MB + 122]);
  for (let i = 1; i < big.ranges.length; i++) assert.equal(big.ranges[i][0], big.ranges[i - 1][1] + 1);
});

test("encrypt/decrypt khứ hồi", () => {
  const e = encrypt("act.abc");
  assert.notEqual(e, "act.abc");
  assert.equal(decrypt(e), "act.abc");
});

test("authorizeUrl có đủ tham số", () => {
  const u = new URL(authorizeUrl("st"));
  assert.equal(u.origin + u.pathname, "https://www.tiktok.com/v2/auth/authorize/");
  assert.equal(u.searchParams.get("redirect_uri"), "https://example.com/api/tiktok/callback");
  assert.equal(u.searchParams.get("scope"), "user.info.basic,video.upload");
  assert.equal(u.searchParams.get("state"), "st");
});

test("kết nối tài khoản, tự làm mới token và đẩy video nháp", async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  let tokenCount = 0;
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    const u = String(url);
    const json = (d: unknown) => new Response(JSON.stringify(d), { status: 200 });
    if (u.endsWith("/v2/oauth/token/")) {
      tokenCount++;
      return json({
        open_id: "oid1",
        scope: "user.info.basic,video.upload",
        access_token: `act${tokenCount}`,
        // Token đầu tiên hết hạn ngay để kiểm tra việc làm mới.
        expires_in: tokenCount === 1 ? 0 : 86400,
        refresh_token: `rft${tokenCount}`,
        refresh_expires_in: 31536000,
        token_type: "Bearer",
      });
    }
    if (u.includes("/v2/user/info/")) return json({ data: { user: { display_name: "Shop Test" } } });
    if (u.endsWith("/inbox/video/init/")) return json({ data: { publish_id: "pub1", upload_url: "https://upload.example/x?t=1" }, error: { code: "ok" } });
    if (u.startsWith("https://upload.example/")) return new Response("", { status: 201 });
    return new Response("not found", { status: 404 });
  }) as typeof fetch;

  await connectAccount("code1");
  assert.equal(listAccounts()[0].display_name, "Shop Test");
  const tokenBody = String(calls[0].init?.body);
  assert.match(tokenBody, /grant_type=authorization_code/);
  assert.match(tokenBody, /redirect_uri=https%3A%2F%2Fexample.com%2Fapi%2Ftiktok%2Fcallback/);

  const file = path.join(tmp, "v.mp4");
  fs.writeFileSync(file, Buffer.alloc(1000, 1));
  const publishId = await uploadDraft("oid1", file);
  assert.equal(publishId, "pub1");

  const refresh = calls.find((c) => String(c.init?.body).includes("grant_type=refresh_token"));
  assert.ok(refresh, "phải làm mới token đã hết hạn");
  assert.match(String(refresh!.init!.body), /refresh_token=rft1/);

  const init = calls.find((c) => c.url.endsWith("/inbox/video/init/"))!;
  assert.equal((init.init!.headers as Record<string, string>).Authorization, "Bearer act2");
  assert.deepEqual(JSON.parse(String(init.init!.body)).source_info, {
    source: "FILE_UPLOAD", video_size: 1000, chunk_size: 1000, total_chunk_count: 1,
  });
  const put = calls.find((c) => c.url.startsWith("https://upload.example/"))!;
  assert.equal(put.init!.method, "PUT");
  assert.equal((put.init!.headers as Record<string, string>)["Content-Range"], "bytes 0-999/1000");

  // Token mới còn hạn thì không làm mới nữa.
  const before = tokenCount;
  assert.equal(await getAccessToken("oid1"), "act2");
  assert.equal(tokenCount, before);
});
