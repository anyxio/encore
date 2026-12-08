"use client";

// End-of-session summary: accuracy, time, rating breakdown, the sentences that
// need more work, and the next group.
import { useSentence } from "@/hooks/useSentence";
import { MODES } from "@/lib/practice/modes";
import type { PracticeMode } from "@/lib/practice/modes";
import type { PracticeSession } from "@/lib/practice/session";
import { formatDuration } from "@/lib/srs/format";
import type { SessionResult } from "@/lib/srs/session";
import { GRADES, GRADE_ZH } from "@/lib/srs/types";
import type { Grade } from "@/lib/srs/types";

const TONE: Record<number, string> = { 1: "crit", 2: "warn", 3: "good", 4: "info" };

/** How each mode turns an answer into a rating. */
const SCORING: Record<PracticeMode, string> = {
  listen: "自评四键直接写入 FSRS",
  dictation: "全对 = 简单 · ≥80% = 一般 · ≥50% = 难 · 其余 = 忘了",
  cloze: "答对 = 一般 · 词对形式错 = 难 · 答错 = 忘了",
  collocation: "一次到位 = 一般 · 错一次 = 难 · 错两次及以上 = 忘了",
};

/** One sentence of the "needs work" list; the sentence itself comes from the cache. */
function MarkedRow({ id, grade }: { id: string; grade: Grade }) {
  const { sentence } = useSentence(id);
  return (
    <li className="practice-mark">
      <span className={`badge st-${TONE[grade]}`}>
        <i className="dot" aria-hidden />
        {GRADE_ZH[grade]}
      </span>
      {sentence ? (
        <>
          <span lang="en">{sentence.en}</span>
          <span className="muted"> {sentence.zh}</span>
        </>
      ) : (
        <span className="muted">{id}</span>
      )}
    </li>
  );
}

export default function PracticeSummary({
  mode,
  session,
  result,
  onStart,
  onHome,
}: {
  mode: PracticeMode;
  session: PracticeSession;
  result: SessionResult;
  onStart: () => void;
  onHome: () => void;
}) {
  const correct = result.counts[3] + result.counts[4];
  const again = Object.entries(session.marks)
    .filter(([, g]) => g <= 2)
    .map(([id]) => id);
  const tiles = [
    {
      label: "正确率",
      value: result.accuracy === null ? "—" : `${Math.round(result.accuracy * 100)}%`,
      note: result.reviews ? `一般 + 简单 ${correct} / 共 ${result.reviews} 次作答` : "本组没有作答",
    },
    { label: "用时", value: formatDuration(result.elapsedMs), note: result.completed ? "本组全部完成" : "提前结束" },
    { label: "本组已学", value: `${result.seen} / ${result.total}`, note: `${MODES[mode].title} · ${SCORING[mode]}` },
  ];

  return (
    <div>
      <h2 style={{ margin: "0 0 4px" }}>{result.completed ? "本组完成" : "本组已结束"}</h2>
      <p className="sec-sub">FSRS 已按本次作答更新每句的到期时间</p>

      <div className="practice-tiles">
        {tiles.map((t) => (
          <div className="practice-tile" key={t.label}>
            <div className="label">{t.label}</div>
            <div className="value">{t.value}</div>
            <div className="note">{t.note}</div>
          </div>
        ))}
      </div>

      <div className="card practice-summary">
        <h3 className="sec-title">评分分布</h3>
        <div className="grade-breakdown">
          {GRADES.map((g) => (
            <span className={`badge st-${TONE[g]}`} key={g}>
              <i className="dot" aria-hidden />
              {GRADE_ZH[g]} {result.counts[g]}
            </span>
          ))}
        </div>

        {again.length ? (
          <>
            <h3 className="sec-title practice-marks-title">需要巩固 · {again.length} 句</h3>
            <ul className="practice-marks">
              {again.map((id) => (
                <MarkedRow key={id} id={id} grade={session.marks[id]} />
              ))}
            </ul>
          </>
        ) : null}

        <div className="stack-ops">
          <button className="btn primary" onClick={onStart}>
            再来一组
          </button>
          <button className="btn" onClick={onHome}>
            返回
          </button>
        </div>
      </div>
    </div>
  );
}
