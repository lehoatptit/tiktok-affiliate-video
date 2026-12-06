import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { authorizeUrl, tiktokConfig } from "@/lib/tiktok";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!tiktokConfig().ready) {
    return NextResponse.json(
      { error: "Chưa cấu hình TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET và PUBLIC_URL trong .env" },
      { status: 500 },
    );
  }
  const state = crypto.randomBytes(16).toString("hex");
  const res = NextResponse.redirect(authorizeUrl(state));
  res.cookies.set("tiktok_state", state, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600, path: "/" });
  return res;
}
