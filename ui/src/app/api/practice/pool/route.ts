// GET /api/practice/pool?domain=<key>
// -> { domain, words: [{ w, pos, level }], collocations: [phrase] }
// Distractor material for the choice variants of cloze and collocation.
import { NextResponse, type NextRequest } from "next/server";
import { poolOf } from "@/lib/sentenceStore";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const domain = req.nextUrl.searchParams.get("domain") ?? "";
  if (!/^[a-z]+$/.test(domain)) return NextResponse.json({ error: "domain is required" }, { status: 400 });
  const pool = await poolOf(domain).catch(() => null);
  if (!pool) return NextResponse.json({ error: `unknown domain "${domain}"` }, { status: 404 });
  return NextResponse.json(pool, { headers: { "Cache-Control": "public, max-age=3600" } });
}
