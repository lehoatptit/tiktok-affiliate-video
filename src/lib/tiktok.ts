import fs from "node:fs";
import { decrypt, encrypt } from "./crypto";
import { getDb } from "./db";

const API = "https://open.tiktokapis.com";
export const TIKTOK_SCOPES = "user.info.basic,video.upload";

export function tiktokConfig() {
  const clientKey = process.env.TIKTOK_CLIENT_KEY ?? "";
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET ?? "";
  const publicUrl = (process.env.PUBLIC_URL ?? "").replace(/\/$/, "");
  return {
    clientKey,
    clientSecret,
    redirectUri: `${publicUrl}/api/tiktok/callback`,
    ready: Boolean(clientKey && clientSecret && publicUrl),
  };
}

export function authorizeUrl(state: string): string {
  const c = tiktokConfig();
  const u = new URL("https://www.tiktok.com/v2/auth/authorize/");
  u.searchParams.set("client_key", c.clientKey);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", TIKTOK_SCOPES);
  u.searchParams.set("redirect_uri", c.redirectUri);
  u.searchParams.set("state", state);
  return u.toString();
}

interface TokenResponse {
  open_id: string;
  scope: string;
  access_token: string;
  expires_in: number;
  refresh_token: string;
  refresh_expires_in: number;
  error?: string;
  error_description?: string;
}

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const c = tiktokConfig();
  const res = await fetch(`${API}/v2/oauth/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_key: c.clientKey, client_secret: c.clientSecret, ...body }),
  });
  const data = (await res.json()) as TokenResponse;
  if (!res.ok || data.error || !data.access_token) {
    throw new Error(`TikTok token lỗi: ${data.error_description ?? data.error ?? res.status}`);
  }
  return data;
}

export interface TikTokAccount {
  open_id: string;
  display_name: string;
  avatar_url: string;
  scope: string;
  expires_at: number;
  refresh_expires_at: number;
}

interface AccountRow extends TikTokAccount {
  access_token: string;
  refresh_token: string;
}

function saveTokens(t: TokenResponse, profile?: { display_name: string; avatar_url: string }) {
  const now = Date.now();
  getDb()
    .prepare(
      `INSERT INTO tiktok_accounts (open_id, display_name, avatar_url, scope, access_token, refresh_token, expires_at, refresh_expires_at)
       VALUES (@open_id, @display_name, @avatar_url, @scope, @access_token, @refresh_token, @expires_at, @refresh_expires_at)
       ON CONFLICT(open_id) DO UPDATE SET
         display_name = COALESCE(NULLIF(@display_name, ''), display_name),
         avatar_url = COALESCE(NULLIF(@avatar_url, ''), avatar_url),
         scope = @scope, access_token = @access_token, refresh_token = @refresh_token,
         expires_at = @expires_at, refresh_expires_at = @refresh_expires_at`,
    )
    .run({
      open_id: t.open_id,
      display_name: profile?.display_name ?? "",
      avatar_url: profile?.avatar_url ?? "",
      scope: t.scope,
      access_token: encrypt(t.access_token),
      refresh_token: encrypt(t.refresh_token),
      expires_at: now + t.expires_in * 1000,
      refresh_expires_at: now + t.refresh_expires_in * 1000,
    });
}

/** Đổi code từ callback lấy token, lấy tên kênh và lưu lại. */
export async function connectAccount(code: string): Promise<TikTokAccount> {
  const t = await tokenRequest({
    code,
    grant_type: "authorization_code",
    redirect_uri: tiktokConfig().redirectUri,
  });
  let profile = { display_name: "", avatar_url: "" };
  try {
    const res = await fetch(`${API}/v2/user/info/?fields=open_id,display_name,avatar_url`, {
      headers: { Authorization: `Bearer ${t.access_token}` },
    });
    const data = (await res.json()) as { data?: { user?: { display_name?: string; avatar_url?: string } } };
    profile = { display_name: data.data?.user?.display_name ?? "", avatar_url: data.data?.user?.avatar_url ?? "" };
  } catch {
    // Tên kênh chỉ để hiển thị; thiếu cũng không sao.
  }
  saveTokens(t, profile);
  return listAccounts().find((a) => a.open_id === t.open_id)!;
}

export function listAccounts(): TikTokAccount[] {
  return getDb()
    .prepare("SELECT open_id, display_name, avatar_url, scope, expires_at, refresh_expires_at FROM tiktok_accounts ORDER BY display_name")
    .all() as TikTokAccount[];
}

export function removeAccount(openId: string): void {
  getDb().prepare("DELETE FROM tiktok_accounts WHERE open_id = ?").run(openId);
}

/** Lấy access token còn hạn, tự làm mới nếu sắp hết hạn. */
export async function getAccessToken(openId: string): Promise<string> {
  const row = getDb().prepare("SELECT * FROM tiktok_accounts WHERE open_id = ?").get(openId) as AccountRow | undefined;
  if (!row) throw new Error("Chưa kết nối tài khoản TikTok này");
  if (row.expires_at - Date.now() > 5 * 60 * 1000) return decrypt(row.access_token);
  if (row.refresh_expires_at < Date.now()) throw new Error("Phiên TikTok đã hết hạn, hãy kết nối lại tài khoản");
  const t = await tokenRequest({ grant_type: "refresh_token", refresh_token: decrypt(row.refresh_token) });
  saveTokens(t);
  return t.access_token;
}

/**
 * Chia file theo quy tắc của TikTok: file ≤ 64 MB gửi một lần;
 * lớn hơn thì chia khúc 10 MB, khúc cuối gánh phần dư (tối đa 128 MB).
 */
export function planChunks(size: number): { chunkSize: number; count: number; ranges: [number, number][] } {
  const SINGLE_MAX = 64 * 1024 * 1024;
  const CHUNK = 10 * 1024 * 1024;
  if (size <= 0) throw new Error("File video rỗng");
  if (size <= SINGLE_MAX) return { chunkSize: size, count: 1, ranges: [[0, size - 1]] };
  const count = Math.floor(size / CHUNK);
  const ranges: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const start = i * CHUNK;
    const end = i === count - 1 ? size - 1 : start + CHUNK - 1;
    ranges.push([start, end]);
  }
  return { chunkSize: CHUNK, count, ranges };
}

interface ApiEnvelope<T> {
  data?: T;
  error?: { code: string; message: string; log_id?: string };
}

async function apiPost<T>(path: string, token: string, body: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as ApiEnvelope<T>;
  if (!res.ok || (data.error && data.error.code !== "ok")) {
    const code = data.error?.code ?? String(res.status);
    const hint =
      code === "spam_risk_too_many_pending_share"
        ? " (đã có 5 video nháp chờ trong 24 giờ, hãy đăng hoặc xoá bớt trong hộp thư TikTok)"
        : res.status === 429
          ? " (gửi quá nhanh, thử lại sau 1 phút)"
          : "";
    throw new Error(`TikTok API lỗi ${code}: ${data.error?.message ?? ""}${hint}`);
  }
  return data.data as T;
}

/** Đẩy video lên hộp thư TikTok của người dùng dưới dạng nháp. */
export async function uploadDraft(openId: string, filePath: string): Promise<string> {
  const token = await getAccessToken(openId);
  const size = fs.statSync(filePath).size;
  const plan = planChunks(size);
  const init = await apiPost<{ publish_id: string; upload_url: string }>("/v2/post/publish/inbox/video/init/", token, {
    source_info: { source: "FILE_UPLOAD", video_size: size, chunk_size: plan.chunkSize, total_chunk_count: plan.count },
  });
  const fd = fs.openSync(filePath, "r");
  try {
    for (const [start, end] of plan.ranges) {
      const buf = Buffer.alloc(end - start + 1);
      fs.readSync(fd, buf, 0, buf.length, start);
      const res = await fetch(init.upload_url, {
        method: "PUT",
        headers: {
          "Content-Type": "video/mp4",
          "Content-Length": String(buf.length),
          "Content-Range": `bytes ${start}-${end}/${size}`,
        },
        body: buf,
      });
      if (!res.ok) throw new Error(`Tải video lên TikTok lỗi HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
    }
  } finally {
    fs.closeSync(fd);
  }
  return init.publish_id;
}

export async function fetchPublishStatus(openId: string, publishId: string): Promise<{ status: string; fail_reason?: string }> {
  const token = await getAccessToken(openId);
  return apiPost("/v2/post/publish/status/fetch/", token, { publish_id: publishId });
}
