// GET /api/sentence/<id> — one sentence in full (words, collocations, chunks)
// for the practice modes and the reading flow. The browser only pulls a
// sentence when it is shown (or just before: the flow prefetches the next few).
import { NextResponse, type NextRequest } from "next/server";
import { sentenceById } from "@/lib/sentenceStore";

// Files are read per request: the index may be rebuilt after a build.
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const HEADERS = { "Cache-Control": "public, max-age=3600" };

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Context): Promise<NextResponse> {
  const { id } = await ctx.params;
  const sentence = await sentenceById(id);
  if (!sentence) return NextResponse.json({ error: "sentence not found" }, { status: 404 });
  return NextResponse.json({ sentence }, { headers: HEADERS });
}
