"use client";

// Shell shared by the four practice modes: top filter -> usable sentence ids ->
// landing / session / summary. The page ships no sentence data; the session
// views fetch the sentence on screen (GET /api/sentence/<id>) and write every
// grade into the same FSRS store as the review mode.

import { useReducer } from "react";
import dynamic from "next/dynamic";
import { useNow } from "@/hooks/useNow";
import { usePracticeIds } from "@/hooks/useSentence";
import { usePracticePrefs } from "@/hooks/usePracticePrefs";
import { useSrsStore } from "@/hooks/useSrs";
import { useStudyFilter } from "@/hooks/useStudyFilter";
import type { AudioManifest } from "@/lib/audio";
import type { PracticeMode } from "@/lib/practice/modes";
import { pickQueue } from "@/lib/practice/queue";
import { practiceReducer } from "@/lib/practice/session";
import type { PracticeSession } from "@/lib/practice/session";
import { sessionResult } from "@/lib/srs/session";
import PracticeHome from "./PracticeHome";
import PracticeSessionView from "./PracticeSession";
import PracticeSummary from "./PracticeSummary";

// PixiJS is ~350KB of JS and only paints after fonts load: keep it off the
// critical path so the text UI hydrates first (same as the review mode).
const PixiFX = dynamic(() => import("@/components/PixiFX"), { ssr: false });

export default function PracticeApp({
  mode,
  domainZh,
  audio,
}: {
  mode: PracticeMode;
  domainZh: Record<string, string>;
  /** Build-time audio manifest; empty until the audio pipeline has run. */
  audio: AudioManifest;
}) {
  const filter = useStudyFilter();
  const srs = useSrsStore();
  const now = useNow(15_000);
  const { prefs, set: setPrefs } = usePracticePrefs();
  const ids = usePracticeIds(mode, filter);
  const [session, dispatch] = useReducer(practiceReducer, null as PracticeSession | null);

  /** `recent` = the sentences of the session just finished; they go to the back of the pick. */
  const start = (recent: string[] = []) => {
    if (ids.status !== "ready" || !ids.ids.length) return;
    dispatch({ type: "start", ids: pickQueue(ids.ids, srs.cards, prefs.size, now, recent), at: Date.now() });
  };
  const quit = () => {
    // Quitting before the first answer goes straight back to the landing.
    if (session && session.reviews === 0) dispatch({ type: "reset" });
    else dispatch({ type: "finish", at: Date.now() });
  };
  const home = () => dispatch({ type: "reset" });

  const finished = session !== null && (session.queue.length === 0 || session.finishedAt !== null);

  return (
    <main className="practice-root">
      <PixiFX />
      <div className="practice-ui page-wrap">
        {session && !finished ? (
          <PracticeSessionView
            mode={mode}
            session={session}
            dispatch={dispatch}
            domainZh={domainZh}
            audio={audio}
            prefs={prefs}
            onQuit={quit}
          />
        ) : session ? (
          <PracticeSummary
            mode={mode}
            session={session}
            result={sessionResult(session)}
            onStart={() => start(session.seen)}
            onHome={home}
          />
        ) : (
          <PracticeHome
            mode={mode}
            ids={ids}
            cards={srs.cards}
            prefs={prefs}
            onPrefs={setPrefs}
            audio={audio}
            now={now}
            onStart={() => start()}
          />
        )}
      </div>
    </main>
  );
}
