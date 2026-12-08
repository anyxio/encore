"use client";

// The teaching words of a sentence as small chips (word · part of speech ·
// meaning); the IPA is on hover.
import type { SentenceWord } from "@/lib/types";

export default function WordChips({ words }: { words: SentenceWord[] }) {
  if (!words?.length) return null;
  return (
    <div className="word-chips">
      {words.map((w, i) => (
        <span key={`${w.w}-${i}`} className="word-chip" title={w.ipa ? `${w.w} ${w.ipa}` : w.w}>
          <b lang="en">{w.w}</b>
          {w.pos ? <span className="word-pos">{w.pos}</span> : null}
          <span className="word-zh">{w.zh}</span>
        </span>
      ))}
    </div>
  );
}
