// Audio availability from the browser: HEAD requests against the audio route,
// sent when the build-time manifest lists nothing for a clip (audio generated
// after the last build). Each sentence is probed once per tab and the answer is
// remembered. Browser-only by construction (fetch): the reading flow probes
// ahead of time, together with the sentences it prefetches (lib/flow/api.ts);
// the practice modes probe from hooks/useSentenceVoices when a card is shown.
import { VOICES, audioUrl, sentenceAudioRel } from "./audio";
import type { Voice, VoiceFlags } from "./audio";

const probed = new Map<string, VoiceFlags>();
const probing = new Map<string, Promise<VoiceFlags>>();

async function headOk(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: "HEAD" });
    return res.ok;
  } catch {
    return false;
  }
}

async function probe(id: string, domain: string): Promise<VoiceFlags> {
  const found = await Promise.all(
    VOICES.map(async (voice): Promise<[Voice, boolean]> => [voice, await headOk(audioUrl(sentenceAudioRel(domain, voice, id)))])
  );
  const flags = Object.fromEntries(found.filter(([, ok]) => ok));
  probed.set(id, flags); // an unreachable route counts as "no clip", as in the manifest
  return flags;
}

/** Which voices exist for the sentence. Probed once per tab; concurrent asks share the requests. */
export function probeSentenceVoices(id: string, domain: string): Promise<VoiceFlags> {
  let pending = probing.get(id);
  if (!pending) {
    const hit = probed.get(id);
    if (hit) return Promise.resolve(hit);
    pending = probe(id, domain);
    probing.set(id, pending);
    const forget = () => {
      probing.delete(id);
    };
    pending.then(forget, forget);
  }
  return pending;
}

/** Answer of an earlier probe, without waiting; undefined when never probed. */
export function probedSentenceVoices(id: string): VoiceFlags | undefined {
  return probed.get(id);
}
