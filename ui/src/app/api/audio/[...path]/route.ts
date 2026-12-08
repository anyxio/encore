// Streams audio files from audio (override the root with EN_AUDIO_ROOT).
//   GET /api/audio/sentences/<domain>/<voice>/<sentenceId>.mp3
//   GET /api/audio/words/<voice>/<headword>.mp3
//   HEAD on the same paths answers "does this clip exist?" without a body.
// Byte ranges are honoured so <audio> elements can seek; anything outside the
// two folders, with a non-audio extension, or missing on disk is a 404.
import { promises as fs } from "node:fs";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";

// Files are read per request: the audio pipeline may land after a build.
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Same default as lib/audioManifest.ts: audio, i.e. ../audio relative to ui. */
const ROOT = process.env.EN_AUDIO_ROOT ? path.resolve(process.env.EN_AUDIO_ROOT) : path.join(process.cwd(), "..", "audio");
const FOLDERS = new Set(["sentences", "words"]);
const TYPES: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".opus": "audio/ogg",
  ".weba": "audio/webm",
  ".flac": "audio/flac",
};
const BASE_HEADERS = { "Accept-Ranges": "bytes", "Cache-Control": "public, max-age=31536000, immutable" };

type Context = { params: Promise<{ path: string[] }> };

/** Resolve the request segments inside ROOT; null when malformed or escaping the root. */
function resolveSafe(segments: string[]): string | null {
  if (segments.length < 2 || segments.length > 8) return null;
  if (!FOLDERS.has(segments[0])) return null;
  for (const s of segments) {
    if (!s || s === "." || s === ".." || /[\\/]/.test(s) || s.includes("\0")) return null;
  }
  const abs = path.resolve(ROOT, ...segments);
  return abs.startsWith(ROOT + path.sep) ? abs : null;
}

function notFound(): NextResponse {
  return NextResponse.json({ error: "audio not found" }, { status: 404 });
}

/** "bytes=a-b" / "bytes=a-" / "bytes=-n" -> inclusive range, "invalid" if unsatisfiable, null if absent. */
function parseRange(header: string | null, size: number): { start: number; end: number } | "invalid" | null {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (!m || (!m[1] && !m[2])) return "invalid";
  let start: number;
  let end: number;
  if (!m[1]) {
    const suffix = Number(m[2]);
    if (suffix === 0) return "invalid";
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] ? Number(m[2]) : size - 1;
  }
  if (start > end || start >= size) return "invalid";
  return { start, end: Math.min(end, size - 1) };
}

/** Does the clip exist? The practice modes probe with HEAD for audio the manifest does not list yet. */
export async function HEAD(_req: NextRequest, ctx: Context): Promise<NextResponse> {
  const { path: segments } = await ctx.params;
  const abs = resolveSafe(segments);
  const type = abs ? TYPES[path.extname(abs).toLowerCase()] : undefined;
  if (!abs || !type) return notFound();
  try {
    await fs.access(/* turbopackIgnore: true */ abs);
  } catch {
    return notFound();
  }
  return new NextResponse(null, { headers: { ...BASE_HEADERS, "Content-Type": type } });
}

export async function GET(req: NextRequest, ctx: Context): Promise<NextResponse> {
  const { path: segments } = await ctx.params;
  const abs = resolveSafe(segments);
  if (!abs) return notFound();
  const type = TYPES[path.extname(abs).toLowerCase()];
  if (!type) return notFound();

  // turbopackIgnore: the root may sit outside the project (EN_AUDIO_ROOT), so
  // file tracing must not try to bundle it — clips are read from disk / storage at runtime.
  let size: number;
  try {
    size = (await fs.stat(/* turbopackIgnore: true */ abs)).size;
  } catch {
    return notFound();
  }

  const headers = new Headers({ ...BASE_HEADERS, "Content-Type": type });
  const range = parseRange(req.headers.get("range"), size);
  if (range === "invalid") {
    return new NextResponse(null, { status: 416, headers: { ...BASE_HEADERS, "Content-Range": `bytes */${size}` } });
  }
  if (range) {
    const length = range.end - range.start + 1;
    const buf = new Uint8Array(length);
    const fh = await fs.open(/* turbopackIgnore: true */ abs, "r");
    try {
      await fh.read(buf, 0, length, range.start);
    } finally {
      await fh.close();
    }
    headers.set("Content-Range", `bytes ${range.start}-${range.end}/${size}`);
    headers.set("Content-Length", String(length));
    return new NextResponse(buf, { status: 206, headers });
  }

  const data = new Uint8Array(await fs.readFile(/* turbopackIgnore: true */ abs));
  headers.set("Content-Length", String(size));
  return new NextResponse(data, { headers });
}
