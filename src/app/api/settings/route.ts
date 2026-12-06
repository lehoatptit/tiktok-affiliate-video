import { NextResponse } from "next/server";
import { SETTING_DEFS, saveSettings, settingsForUi } from "@/lib/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(settingsForUi());
}

/** Lưu cài đặt. Key bí mật bỏ trống hoặc còn dạng "••••" thì giữ nguyên giá trị cũ. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, string> | null;
  if (!body) return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  const values: Record<string, string> = {};
  for (const d of SETTING_DEFS) {
    if (!(d.key in body)) continue;
    const v = String(body[d.key] ?? "");
    if (d.type === "secret" && (v.startsWith("••••") || v === "")) continue;
    values[d.key] = v;
  }
  if (Array.isArray((body as Record<string, unknown>).clear)) {
    for (const k of (body as unknown as { clear: string[] }).clear) values[k] = "";
  }
  try {
    saveSettings(values);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
  return NextResponse.json(settingsForUi());
}
