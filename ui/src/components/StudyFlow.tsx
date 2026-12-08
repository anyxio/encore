"use client";

// Study flow orchestrator: shared filter -> card stack navigation, word panel,
// audio playback and self-rating that writes to the FSRS schedule. Text stays
// in the DOM (crisp EN/zh/IPA); PixiFX adds the motion layer behind.
// The page ships only the sentence ids (lib/studyIndex) and the first card: the
// card on screen is fetched when it becomes the target and the next few are
// prefetched (hooks/useFlowSentence); a word entry is looked up when it is
// clicked (lib/wordLookup).
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useFlowSentence } from "@/hooks/useFlowSentence";
import { useNow } from "@/hooks/useNow";
import { srsActions, useSrsStore } from "@/hooks/useSrs";
import { useStudyFilter } from "@/hooks/useStudyFilter";
import { audioUrl, pickVoice, sentenceAudioRel } from "@/lib/audio";
import { burstCard, hasModifier, isEditableTarget, isSpace } from "@/lib/dom";
import type { FlowSentence } from "@/lib/flow/api";
import { filterStudyIndex } from "@/lib/studyIndex";
import type { StudyIndex } from "@/lib/studyIndex";
import { play } from "@/lib/player";
import { previewDue } from "@/lib/srs/engine";
import { dueLabel } from "@/lib/srs/queue";
import type { Grade } from "@/lib/srs/types";
import type { Sentence, WordEntry } from "@/lib/types";
import { fetchWord, peekWord } from "@/lib/wordLookup";
import type { WordLookup } from "@/lib/wordLookup";
import FlowRateBar, { DueBadge } from "./flow/FlowRateBar";
import SentenceCard from "./SentenceCard";
import WordPanel from "./WordPanel";

// PixiJS is ~350KB of JS and only paints after fonts load: keep it off the
// critical path so the text UI hydrates first.
const PixiFX = dynamic(() => import("./PixiFX"), { ssr: false });

/** The word panel: the entry that was looked up (null = not in the index), or one still loading. */
type PickedWord =
  | { headword: string; surface: string; from: Sentence; status: "loading" }
  | { headword: string; surface: string; from: Sentence; status: "ready"; lookup: WordLookup | null };

export default function StudyFlow({
  index,
  initial,
  domainZh,
}: {
  /** Every sentence id in library order, with its level and difficulty. */
  index: StudyIndex;
  /** The first card of the unfiltered list, shipped with the page. */
  initial: FlowSentence | null;
  domainZh: Record<string, string>;
}) {
  const { domain, level, diff, set } = useStudyFilter();
  const srs = useSrsStore();
  const now = useNow();
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<PickedWord | null>(null);
  // Ticket of the latest word click: a lookup that lands after a newer click is dropped.
  const pickSeq = useRef(0);
  // Id of the sentence whose translation is shown: a new card is hidden by construction.
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [lastRated, setLastRated] = useState<{ id: string; grade: Grade } | null>(null);
  const shownAt = useRef(Date.now());

  const filtered = useMemo(() => filterStudyIndex(index, { domain, level, diff }), [index, domain, level, diff]);
  const at = Math.min(idx, Math.max(0, filtered.length - 1));
  const flow = useFlowSentence(filtered, at, initial);
  // The card on screen: the sentence navigated to, or — while it loads — the one before it.
  const cur = filtered.length ? flow.shown : null;
  const zhShown = cur !== null && revealedId === cur.sentence.id;
  const voices = cur?.voices ?? [];
  const rec = cur ? srs.cards[cur.sentence.id] : undefined;
  const locked = cur !== null && lastRated?.id === cur.sentence.id;
  const previews = useMemo(() => previewDue(rec, now), [rec, now.getTime()]);

  // Stamp when the current card appeared (before paint) for the time-on-card stat.
  useLayoutEffect(() => {
    shownAt.current = Date.now();
  }, [cur?.sentence.id]);

  const toggleZh = () => setRevealedId((id) => (id === cur?.sentence.id ? null : (cur?.sentence.id ?? null)));

  const go = useCallback(
    (delta: number) => {
      if (!filtered.length) return;
      setIdx((i) => {
        const base = Math.min(i, filtered.length - 1);
        return (base + delta + filtered.length) % filtered.length;
      });
      burstCard(0.3);
    },
    [filtered.length]
  );

  const speak = useCallback(() => {
    if (!cur) return;
    const voice = pickVoice(cur.voices, srs.settings.voice);
    const { id, domain } = cur.sentence;
    if (voice) play(id, voice, audioUrl(sentenceAudioRel(domain, voice, id)));
    else setRevealedId(id); // no audio for this sentence: space reveals the translation instead
  }, [cur, srs.settings.voice]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (hasModifier(e) || isEditableTarget(e.target)) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        go(e.key === "ArrowRight" ? 1 : -1);
      } else if (isSpace(e)) {
        e.preventDefault(); // no page scroll, and a focused button must not re-fire
        speak();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, speak]);

  // reset out-of-range index when filters change
  useEffect(() => {
    setIdx((i) => Math.min(i, Math.max(0, filtered.length - 1)));
  }, [filtered.length]);

  // A word the index does not have falls back to its form in the sentence's annotation.
  const entryOf = (p: Extract<PickedWord, { status: "ready" }>): WordEntry | undefined => {
    if (p.lookup) return p.lookup.entry;
    const { from, headword, surface } = p;
    const local = from.words.find((w) => w.w.toLowerCase() === surface.toLowerCase() || w.w.toLowerCase() === headword);
    return local ? { ...local, domains: [from.domain], sentenceIds: [from.id] } : undefined;
  };

  const pickWord = (match: string, surface: string) => {
    const from = cur?.sentence;
    if (!from) return;
    const seq = ++pickSeq.current;
    const settle = (lookup: WordLookup | null) => {
      if (seq !== pickSeq.current) return; // a later click wins
      setPicked({ headword: match, surface, from, status: "ready", lookup });
    };
    const hit = peekWord(match);
    if (hit !== undefined) {
      settle(hit);
      return;
    }
    setPicked({ headword: match, surface, from, status: "loading" });
    fetchWord(match).then(settle, () => settle(null)); // unreachable index: same path as "not found"
  };

  const closeWord = () => {
    pickSeq.current += 1;
    setPicked(null);
  };

  const jumpSentence = (id: string) => {
    const i = index.ids.indexOf(id);
    if (i < 0) return;
    set({ domain: "all", level: "all", diff: "all" });
    setIdx(i); // filtered === every id once the filter is cleared
  };

  const rate = (grade: Grade) => {
    if (!cur || locked) return;
    // Card view time counts as study time, capped so an idle tab cannot inflate it.
    srsActions.review(cur.sentence.id, grade, new Date(), Math.min(Date.now() - shownAt.current, 120_000));
    setLastRated({ id: cur.sentence.id, grade });
    burstCard(0.5);
  };

  const undo = () => {
    srsActions.undo();
    setLastRated(null);
  };

  // A looked-up word with nothing to show (not in the index, nor in the annotation) closes the panel.
  const ready = picked?.status === "ready" ? picked : null;
  const entry = ready ? entryOf(ready) : undefined;

  return (
    <div className="flow-root">
      <PixiFX />
      <div className="flow-ui page-wrap">
        <div className="flow-cols">
          <div>
            {cur ? (
              <>
                <SentenceCard
                  key={cur.sentence.id}
                  sentence={cur.sentence}
                  selected={picked?.headword ?? null}
                  onPickWord={pickWord}
                  voices={voices}
                  extra={<DueBadge due={dueLabel(rec, now)} />}
                  zhShown={zhShown}
                  onZhToggle={toggleZh}
                />
                <FlowRateBar
                  previews={previews}
                  now={now}
                  locked={locked}
                  lastGrade={lastRated?.grade}
                  onRate={rate}
                  onUndo={undo}
                />
              </>
            ) : filtered.length === 0 ? (
              <div className="card muted">该筛选下暂无句子。</div>
            ) : flow.status === "error" ? (
              <div className="card muted" role="alert">
                这一句加载失败。
                <button className="btn" onClick={flow.retry}>
                  重试
                </button>
              </div>
            ) : (
              <div className="card muted" role="status">
                句子加载中…
              </div>
            )}
            <div className="stack-ops">
              <button className="btn" onClick={() => go(-1)}>← 上一句</button>
              <button className="btn primary" onClick={() => go(1)}>下一句 →</button>
            </div>
            {cur ? (
              <div className="count-hint">
                {at + 1} / {filtered.length} · {flow.id} · ←/→ 翻牌 · 空格 播放
                {voices.length ? "" : "（本句无音频，空格显示中文）"}
                {/* The counter follows the keys at once; the card catches up when it was not prefetched. */}
                {flow.status === "loading" ? " · 加载中…" : ""}
              </div>
            ) : null}
          </div>

          {picked?.status === "loading" ? (
            <aside className="card word-panel muted" style={{ fontSize: 13 }} role="status">
              词卡加载中…
            </aside>
          ) : ready && entry ? (
            <WordPanel
              entry={entry}
              fromSentenceId={ready.from.id}
              domainZh={domainZh}
              voices={ready.lookup?.voices}
              onClose={closeWord}
              onJumpSentence={jumpSentence}
            />
          ) : (
            <aside className="card word-panel muted" style={{ fontSize: 13 }}>
              点击句中带虚线下划线的单词，查看音标 / 词根 / 词族 / 例句。
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
