"use client";

// One review batch: English front, hidden translation, reveal (space / click),
// then a four-key rating. Cards still in (re)learning steps are sent to the
// back of the queue and come back once more within the same batch.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import AudioButtons from "@/components/audio/AudioButtons";
import { useNow } from "@/hooks/useNow";
import { srsActions, useSrsStore } from "@/hooks/useSrs";
import { voicesOf } from "@/lib/audio";
import type { VoiceFlags } from "@/lib/audio";
import { burstCard, hasModifier, isEditableTarget, isSpace } from "@/lib/dom";
import { isLearning, previewDue } from "@/lib/srs/engine";
import { formatUntil, overdueDays } from "@/lib/srs/format";
import { sessionPosition } from "@/lib/srs/session";
import type { ReviewSession, SessionAction } from "@/lib/srs/session";
import { GRADES, GRADE_ZH, STATE_ZH } from "@/lib/srs/types";
import type { Grade, StoredCard } from "@/lib/srs/types";
import type { StudyCard } from "@/lib/types";

const TONE: Record<Grade, string> = { 1: "crit", 2: "warn", 3: "good", 4: "info" };

function stateBadge(rec: StoredCard | undefined, now: Date): { text: string; tone: string } {
  if (!rec) return { text: "新卡", tone: "new" };
  if (rec.state !== 2) return { text: STATE_ZH[rec.state], tone: "warn" };
  const late = overdueDays(rec.due, now);
  return late > 0 ? { text: `复习 · 逾期 ${late} 天`, tone: "crit" } : { text: "今日复习", tone: "ok" };
}

export default function ReviewSessionView({
  session,
  dispatch,
  byId,
  domainZh,
  sentenceAudio,
  onQuit,
}: {
  session: ReviewSession;
  dispatch: (a: SessionAction) => void;
  byId: Map<string, StudyCard>;
  domainZh: Record<string, string>;
  sentenceAudio: Record<string, VoiceFlags>;
  onQuit: () => void;
}) {
  const srs = useSrsStore();
  const now = useNow(15_000);
  const shownAt = useRef(Date.now());
  const id = session.queue[0];
  const card = id !== undefined ? byId.get(id) : undefined;
  const rec = id !== undefined ? srs.cards[id] : undefined;
  const previews = useMemo(() => previewDue(rec, now), [rec, now.getTime()]);
  const pos = sessionPosition(session);

  useLayoutEffect(() => {
    shownAt.current = Date.now();
  }, [id]);

  const rate = useCallback(
    (grade: Grade) => {
      if (!id || !session.revealed || session.queue[0] !== id) return;
      // Time on card counts as study time, capped so an idle tab cannot inflate it.
      const next = srsActions.review(id, grade, new Date(), Math.min(Date.now() - shownAt.current, 300_000));
      burstCard(0.5);
      dispatch({ type: "rate", id, grade, requeue: isLearning(next) });
    },
    [id, session.revealed, session.queue, dispatch]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (hasModifier(e) || isEditableTarget(e.target)) return;
      if (isSpace(e) || e.key === "Enter") {
        e.preventDefault(); // no page scroll, and a focused button must not re-fire
        if (!session.revealed) dispatch({ type: "reveal" });
        return;
      }
      if (session.revealed && (e.key === "1" || e.key === "2" || e.key === "3" || e.key === "4")) {
        e.preventDefault();
        rate(Number(e.key) as Grade);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [session.revealed, dispatch, rate]);

  if (!card) return <div className="card muted">卡片数据缺失，请结束本组后重新开始。</div>;

  const state = stateBadge(rec, now);
  const pct = pos.total ? Math.round((pos.done / pos.total) * 100) : 0;
  const reveal = () => {
    if (!session.revealed) dispatch({ type: "reveal" });
  };

  return (
    <div className="review-session">
      <div className="review-top">
        <span className="review-progress" aria-live="polite">
          {pos.again ? "再次出现" : `第 ${pos.current} / ${pos.total} 张`} · 还剩 {session.queue.length} 张
        </span>
        <span
          className="meter-track review-meter"
          role="progressbar"
          aria-label="本组进度"
          aria-valuemin={0}
          aria-valuemax={pos.total}
          aria-valuenow={pos.done}
        >
          <span className="meter-fill" style={{ width: `${pct}%` }} />
        </span>
        <button className="btn" onClick={onQuit}>
          结束本组
        </button>
      </div>

      <article className="card sentence-card review-card" key={card.id} data-sid={card.id}>
        <div className="sc-head">
          <span className="badge lv">{card.level}</span>
          <span className="badge">{domainZh[card.domain] ?? card.domain}</span>
          <span className="badge">{card.id}</span>
          <span className={`badge st-${state.tone}`}>
            <i className="dot" aria-hidden />
            {state.text}
          </span>
          <AudioButtons
            target={{ kind: "sentence", id: card.id, domain: card.domain }}
            voices={voicesOf(sentenceAudio[card.id])}
            label={card.id}
          />
        </div>
        <p className="en-line review-en" lang="en">
          {card.en}
        </p>
        <p
          className={`zh-line review-zh${session.revealed ? "" : " zh-mask"}`}
          aria-hidden={!session.revealed}
          onClick={reveal}
          title={session.revealed ? undefined : "点击显示中文"}
        >
          {card.zh}
        </p>
      </article>

      {session.revealed ? (
        <div className="grade-row" role="group" aria-label="评分">
          {GRADES.map((g) => (
            <button key={g} type="button" className={`rate-btn grade-btn st-${TONE[g]}`} onClick={() => rate(g)}>
              <span className="grade-top">
                <span className="rate-name">
                  <i className="dot" aria-hidden />
                  {GRADE_ZH[g]}
                </span>
                <kbd className="kbd">{g}</kbd>
              </span>
              <span className="rate-ivl">{formatUntil(previews[g], now)}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="grade-row">
          <button className="btn primary big" onClick={reveal}>
            显示中文 <kbd className="kbd kbd-inverse">空格</kbd>
          </button>
        </div>
      )}

      <div className="count-hint">空格 / 点击译文区 显示中文 · 评分：1 忘了 · 2 难 · 3 一般 · 4 简单</div>
    </div>
  );
}
