"use client";

// Review mode: landing (today's queue) -> study session -> summary. Scheduling
// state lives in the localStorage store; a batch is a snapshot of it taken when
// the user presses start. Text stays in the DOM; PixiFX paints behind.
import { useMemo, useReducer } from "react";
import dynamic from "next/dynamic";
import { useNow } from "@/hooks/useNow";
import { useSrsStore } from "@/hooks/useSrs";
import { useStudyFilter } from "@/hooks/useStudyFilter";
import type { VoiceFlags } from "@/lib/audio";
import { filterCards } from "@/lib/filter";
import { buildBatch, nextBatchAt, overview } from "@/lib/srs/queue";
import { sessionReducer, sessionResult } from "@/lib/srs/session";
import type { ReviewSession } from "@/lib/srs/session";
import type { StudyCard } from "@/lib/types";
import ReviewHome from "./ReviewHome";
import ReviewSessionView from "./ReviewSession";
import ReviewSummary from "./ReviewSummary";

// PixiJS is ~350KB of JS and only paints after fonts load: keep it off the
// critical path so the text UI hydrates first.
const PixiFX = dynamic(() => import("@/components/PixiFX"), { ssr: false });

export default function ReviewApp({
  cards,
  domainZh,
  sentenceAudio,
}: {
  cards: StudyCard[];
  domainZh: Record<string, string>;
  /** sentence id -> voices available, from the build-time audio manifest. */
  sentenceAudio: Record<string, VoiceFlags>;
}) {
  const { domain, level, diff } = useStudyFilter();
  const srs = useSrsStore();
  const now = useNow(15_000);

  const filtered = useMemo(() => filterCards(cards, { domain, level, diff }), [cards, domain, level, diff]);
  const ov = useMemo(() => overview(filtered, srs, now), [filtered, srs, now.getTime()]);
  const batch = useMemo(() => buildBatch(ov, srs.settings), [ov, srs.settings]);
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const [session, dispatch] = useReducer(sessionReducer, null as ReviewSession | null);

  const start = () => {
    dispatch({ type: "start", ids: batch.map((c) => c.id), at: Date.now() });
  };
  const quit = () => {
    // Quitting before the first rating goes straight back to the landing.
    if (session && session.reviews === 0) dispatch({ type: "reset" });
    else dispatch({ type: "finish", at: Date.now() });
  };
  const home = () => dispatch({ type: "reset" });

  const finished = session !== null && (session.queue.length === 0 || session.finishedAt !== null);
  const dueInBatch = Math.min(ov.due.length, srs.settings.batchSize);

  return (
    <main className="review-root">
      <PixiFX />
      <div className="review-ui page-wrap">
        {session && !finished ? (
          <ReviewSessionView
            session={session}
            dispatch={dispatch}
            byId={byId}
            domainZh={domainZh}
            sentenceAudio={sentenceAudio}
            onQuit={quit}
          />
        ) : session ? (
          <ReviewSummary
            result={sessionResult(session)}
            nextAt={nextBatchAt(ov, srs.settings, now)}
            batchCount={batch.length}
            now={now}
            onNext={start}
            onHome={home}
          />
        ) : (
          <ReviewHome
            due={ov.due.length}
            learning={ov.learning}
            fresh={ov.fresh.length}
            studied={ov.studied}
            total={filtered.length}
            batchCount={batch.length}
            newInBatch={batch.length - dueInBatch}
            nextAt={nextBatchAt(ov, srs.settings, now)}
            now={now}
            onStart={start}
          />
        )}
      </div>
    </main>
  );
}
