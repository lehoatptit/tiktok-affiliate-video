import { NextResponse, type NextRequest } from "next/server";
import { connectAccount } from "@/lib/tiktok";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const back = (q: string) => {
    const base = (process.env.PUBLIC_URL || url.origin).replace(/\/$/, "");
    const res = NextResponse.redirect(`${base}/tiktok?${q}`);
    res.cookies.delete("tiktok_state");
    return res;
  };
  const err = url.searchParams.get("error");
  if (err) return back(`error=${encodeURIComponent(url.searchParams.get("error_description") || err)}`);

  const state = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  if (!state || state !== req.cookies.get("tiktok_state")?.value) return back("error=state_mismatch");
  if (!code) return back("error=missing_code");

  try {
    await connectAccount(code);
    return back("connected=1");
  } catch (e) {
    return back(`error=${encodeURIComponent(e instanceof Error ? e.message : String(e))}`);
  }
}
