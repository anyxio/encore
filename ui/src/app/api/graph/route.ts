// GET /api/graph — the root clusters with the rank of each word (node size),
// for the /graph constellation. The page fetches it when it mounts; the entry
// of a clicked word then comes from GET /api/word/<headword>.
import { NextResponse } from "next/server";
import { graphData } from "@/lib/clusterStore";

// Files are read per request: the index may be rebuilt after a build.
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(): Promise<NextResponse> {
  const data = await graphData().catch(() => null);
  if (!data) return NextResponse.json({ error: "graph unavailable" }, { status: 500 });
  return NextResponse.json(data, { headers: { "Cache-Control": "public, max-age=3600" } });
}
