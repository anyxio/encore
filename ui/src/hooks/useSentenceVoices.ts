"use client";

// Voices that can be played for a sentence. The build-time manifest wins; when
// it lists nothing for the sentence (audio generated after the last build) the
// audio route is probed once per sentence with HEAD requests, and the result is
// remembered for the tab (lib/audioProbe).
import { useEffect, useState } from "react";
import { voicesOf } from "@/lib/audio";
import type { Voice, VoiceFlags } from "@/lib/audio";
import { probeSentenceVoices, probedSentenceVoices } from "@/lib/audioProbe";

export function useSentenceVoices(id: string, domain: string, manifest: VoiceFlags | undefined): Voice[] {
  const known = voicesOf(manifest);
  const [extra, setExtra] = useState<VoiceFlags | null>(null);

  useEffect(() => {
    if (known.length) return;
    const hit = probedSentenceVoices(id);
    if (hit) {
      setExtra(hit);
      return;
    }
    let live = true;
    probeSentenceVoices(id, domain).then((flags) => {
      if (live) setExtra(flags);
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, domain, known.length]);

  return known.length ? known : voicesOf(extra ?? undefined);
}
