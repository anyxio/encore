"use client";

// Female / male play buttons for a sentence or a word. Renders nothing when the
// build-time manifest lists no voice for the clip, so pages degrade silently.
import { useAudio } from "@/hooks/useAudio";
import { srsActions } from "@/hooks/useSrs";
import { audioUrl, sentenceAudioRel, VOICE_ZH, wordAudioRel } from "@/lib/audio";
import type { Voice } from "@/lib/audio";
import { play } from "@/lib/player";

export type AudioTarget = { kind: "sentence"; id: string; domain: string } | { kind: "word"; headword: string };

export default function AudioButtons({ target, voices, label }: { target: AudioTarget; voices: Voice[]; label?: string }) {
  const { playing, failed } = useAudio();
  if (!voices.length) return null;

  const key = target.kind === "sentence" ? target.id : `w:${target.headword}`;
  const url = (voice: Voice) =>
    audioUrl(target.kind === "sentence" ? sentenceAudioRel(target.domain, voice, target.id) : wordAudioRel(voice, target.headword));

  return (
    <span className="audio-btns" role="group" aria-label={label ?? "播放音频"}>
      {voices.map((voice) => {
        const on = playing?.key === key && playing.voice === voice;
        return (
          <button
            key={voice}
            type="button"
            className={`chip audio-btn${on ? " on" : ""}`}
            aria-pressed={on}
            aria-label={`${label ? `${label}·` : ""}${VOICE_ZH[voice]}播放`}
            onClick={() => {
              play(key, voice, url(voice));
              srsActions.updateSettings({ voice }); // last used voice becomes the space-bar voice
            }}
          >
            <span className="audio-icon" aria-hidden>
              {on ? "■" : "▶"}
            </span>
            {on ? "播放中" : VOICE_ZH[voice]}
          </button>
        );
      })}
      {failed?.key === key ? (
        <span className="audio-fail" role="alert">
          音频加载失败
        </span>
      ) : null}
    </span>
  );
}
