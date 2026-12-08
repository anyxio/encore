// GET /api/practice/ids?mode=<mode>&domain=<key|all>&level=<L|all>&diff=<i+n|all>
// -> { mode, domain, level, diff, count, ids }: the sentences of the filter the
// mode can use (cloze needs a blankable word, collocation a usable ✗ note).
import { NextResponse, type NextRequest } from "next/server";
import { normalizeFilter } from "@/lib/filter";
import { PRACTICE_MODES } from "@/lib/practice/modes";
import type { PracticeMode } from "@/lib/practice/modes";
import { idsFor } from "@/lib/sentenceStore";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const p = req.nextUrl.searchParams;
  const mode = p.get("mode");
  if (!mode || !(PRACTICE_MODES as readonly string[]).includes(mode)) {
    return NextResponse.json({ error: `unknown mode; use one of ${PRACTICE_MODES.join(", ")}` }, { status: 400 });
  }
  const filter = normalizeFilter({
    domain: p.get("domain") ?? undefined,
    level: p.get("level") ?? undefined,
    diff: p.get("diff") ?? undefined,
  });
  const ids = await idsFor(mode as PracticeMode, filter);
  return NextResponse.json({ mode, ...filter, count: ids.length, ids }, { headers: { "Cache-Control": "public, max-age=3600" } });
}
