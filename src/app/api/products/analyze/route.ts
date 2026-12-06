import { NextResponse } from "next/server";
import { listProducts } from "@/lib/products";
import { analyzeProducts } from "@/lib/providers/productAnalysis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** AI phân tích các sản phẩm chưa chấm (tối đa 40, ưu tiên điểm cơ bản cao). */
export async function POST(req: Request) {
  const { all } = (await req.json().catch(() => ({}))) as { all?: boolean };
  const targets = listProducts(500)
    .filter((p) => all || p.ai_score === null)
    .slice(0, 40);
  if (!targets.length) return NextResponse.json({ analyzed: 0 });
  try {
    const analyzed = await analyzeProducts(targets);
    return NextResponse.json({ analyzed });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
