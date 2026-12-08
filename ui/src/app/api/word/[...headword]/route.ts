// GET /api/word/<headword> — one entry of the word index (the fields of
// index/words.json) and the voices its clip has, for the word panel of the
// reading flow and for a clicked node of the graph. The lookup ignores case;
// a headword the index does not have is a 404.
import { NextResponse, type NextRequest } from "next/server";
import { wordVoices } from "@/lib/audio";
import { loadAudioManifest } from "@/lib/audioManifest";
import { wordByHeadword } from "@/lib/wordStore";

// Files are read per request: the index and the audio may be rebuilt after a build.
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const HEADERS = { "Cache-Control": "public, max-age=3600" };

// Catch-all so that a headword with a slash ("go/no-go") survives the path.
type Context = { params: Promise<{ headword: string[] }> };

export async function GET(_req: NextRequest, ctx: Context): Promise<NextResponse> {
  const { headword } = await ctx.params;
  const entry = await wordByHeadword(headword.join("/"));
  if (!entry) return NextResponse.json({ error: "word not found" }, { status: 404 });
  const audio = await loadAudioManifest();
  return NextResponse.json({ entry, voices: wordVoices(audio, entry.w) }, { headers: HEADERS });
}
