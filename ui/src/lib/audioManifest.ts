// Server-only: reads audio/manifest.json at build time. The audio pipeline
// may not have run yet, so a missing or malformed file degrades to an empty
// manifest (no play buttons) instead of failing the build.
import { promises as fs } from "node:fs";
import path from "node:path";
import { EMPTY_MANIFEST } from "./audio";
import type { AudioManifest, VoiceFlags } from "./audio";

/** Same root as app/api/audio/[...path]/route.ts: audio next to ui. */
export const AUDIO_ROOT = process.env.EN_AUDIO_ROOT ? path.resolve(process.env.EN_AUDIO_ROOT) : path.join(process.cwd(), "..", "audio");

function cleanFlags(value: unknown): VoiceFlags {
  if (!value || typeof value !== "object") return {};
  const v = value as Record<string, unknown>;
  return { female: v.female === true, male: v.male === true };
}

function cleanTable(value: unknown): Record<string, VoiceFlags> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, VoiceFlags> = {};
  for (const [key, flags] of Object.entries(value as Record<string, unknown>)) {
    const clean = cleanFlags(flags);
    if (clean.female || clean.male) out[key] = clean;
  }
  return out;
}

export async function loadAudioManifest(): Promise<AudioManifest> {
  try {
    const raw = await fs.readFile(path.join(AUDIO_ROOT, "manifest.json"), "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return EMPTY_MANIFEST;
    const t = parsed as Record<string, unknown>;
    return { sentences: cleanTable(t.sentences), words: cleanTable(t.words) };
  } catch {
    // No manifest yet (or unreadable): audio is simply unavailable.
    return EMPTY_MANIFEST;
  }
}
