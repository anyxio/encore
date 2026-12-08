// Audio path conventions shared by the server loader, the route handler and
// the client UI. Isomorphic: no node APIs here.
//
// Files live under audio/ (override the root with EN_AUDIO_ROOT):
//   sentences/<domain>/<voice>/<sentenceId>.mp3
//   words/<voice>/<headword>.mp3        (spaces and slashes in the headword -> "_";
//                                        a capital after the first letter adds "~")
// Availability comes from audio/manifest.json, read at build time:
//   { sentences: { "<id>": { female: true, male: true } },
//     words:     { "<headword>": { female: true, male: true } } }

export type Voice = "female" | "male";
export const VOICES: Voice[] = ["female", "male"];
export const VOICE_ZH: Record<Voice, string> = { female: "女声", male: "男声" };

export type VoiceFlags = Partial<Record<Voice, boolean>>;
export interface AudioManifest {
  sentences: Record<string, VoiceFlags>;
  words: Record<string, VoiceFlags>;
}

export const EMPTY_MANIFEST: AudioManifest = { sentences: {}, words: {} };

/** Voices flagged available in the manifest, in stable female-then-male order. */
export function voicesOf(flags: VoiceFlags | undefined | null): Voice[] {
  if (!flags) return [];
  return VOICES.filter((v) => flags[v] === true);
}

/**
 * Headword -> file stem: every space and slash becomes one underscore.
 * A capital after the first letter (SAD, eSIM, New York) adds a trailing "~",
 * so the clip never shares a file with its lowercase twin on a case-insensitive
 * file system (macOS: sad.mp3 and SAD.mp3 are the same file).
 */
export function sanitizeHeadword(headword: string): string {
  const trimmed = headword.trim();
  const stem = trimmed.replace(/[ /]/g, "_");
  return /[A-Z]/.test(trimmed.slice(1)) ? `${stem}~` : stem;
}

export function sentenceAudioRel(domain: string, voice: Voice, sentenceId: string): string {
  return `sentences/${domain}/${voice}/${sentenceId}.mp3`;
}

export function wordAudioRel(voice: Voice, headword: string): string {
  return `words/${voice}/${sanitizeHeadword(headword)}.mp3`;
}

/** Voice for the space bar: the preferred one if this clip has it, else the first available. */
export function pickVoice(voices: Voice[], preferred: Voice): Voice | undefined {
  return voices.includes(preferred) ? preferred : voices[0];
}

/** Relative file path -> URL of the streaming route handler. */
export function audioUrl(rel: string): string {
  return `/api/audio/${rel.split("/").map(encodeURIComponent).join("/")}`;
}

/**
 * Voices available for a word. The manifest is keyed by the headword; the
 * sanitized stem is accepted as a fallback key in case the generator used it.
 */
export function wordVoices(manifest: Pick<AudioManifest, "words">, headword: string): Voice[] {
  const direct = manifest.words[headword];
  if (direct) return voicesOf(direct);
  const stem = sanitizeHeadword(headword);
  return stem === headword ? [] : voicesOf(manifest.words[stem]);
}
