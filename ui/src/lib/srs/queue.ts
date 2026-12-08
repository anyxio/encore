// Pure scheduling queries over (filtered) study cards + the scheduling store:
// what is due, what is new, what goes into the next batch, and next-review labels.
import type { StudyCard } from "../types";
import { endOfDay, formatDueDate, formatUntil, overdueDays } from "./format";
import type { SrsSettings, SrsState, StoredCard } from "./types";

export interface DueOverview {
  /** Due by the end of today (learning steps included), most overdue first. */
  due: StudyCard[];
  /** Never studied. */
  fresh: StudyCard[];
  /** Cards inside short-term (re)learning steps. */
  learning: number;
  /** Cards with at least one rating. */
  studied: number;
  /** Earliest due time after today among studied cards (epoch ms). */
  nextDue: number | null;
}

export function overview(cards: StudyCard[], srs: SrsState, now: Date): DueOverview {
  const limit = endOfDay(now).getTime();
  const due: { card: StudyCard; at: number }[] = [];
  const fresh: StudyCard[] = [];
  let learning = 0;
  let studied = 0;
  let nextDue: number | null = null;
  for (const card of cards) {
    const rec: StoredCard | undefined = srs.cards[card.id];
    if (!rec) {
      fresh.push(card);
      continue;
    }
    studied += 1;
    if (rec.state === 1 || rec.state === 3) learning += 1;
    if (rec.due <= limit) due.push({ card, at: rec.due });
    else if (nextDue === null || rec.due < nextDue) nextDue = rec.due;
  }
  due.sort((a, b) => a.at - b.at);
  return { due: due.map((d) => d.card), fresh, learning, studied, nextDue };
}

/** One study batch: due cards first, then new cards filling the remaining slots. */
export function buildBatch(ov: DueOverview, settings: SrsSettings): StudyCard[] {
  const size = Math.max(1, settings.batchSize);
  const due = ov.due.slice(0, size);
  const room = size - due.length;
  const newCount = settings.newPerBatch === null ? room : Math.min(room, settings.newPerBatch);
  return newCount > 0 ? [...due, ...ov.fresh.slice(0, newCount)] : due;
}

/**
 * When the next batch can start: right now if anything is due or new is allowed,
 * otherwise the earliest future due time; null when the filter is exhausted.
 */
export function nextBatchAt(ov: DueOverview, settings: SrsSettings, now: Date): number | null {
  if (buildBatch(ov, settings).length > 0) return now.getTime();
  return ov.nextDue;
}

/** Landing / summary copy for "when does the next batch become available". */
export function describeNextBatch(nextAt: number | null, batchCount: number, now: Date): string {
  if (nextAt === null) return "当前筛选下没有待学的句子。";
  if (nextAt <= now.getTime()) return `现在就可以开始 · 本组 ${batchCount} 张`;
  return `下一批到期：${formatUntil(nextAt, now)} · ${formatDueDate(nextAt, now)}`;
}

export interface DueLabel {
  text: string;
  tone: "new" | "ok" | "due";
  /** Full due moment for a tooltip. */
  title: string;
}

/** Next-review marker for a sentence card. */
export function dueLabel(rec: StoredCard | undefined, now: Date): DueLabel {
  if (!rec) return { text: "未排程", tone: "new", title: "还没有给这句评分" };
  const late = overdueDays(rec.due, now);
  if (late > 0) return { text: `已到期 · 逾期 ${late} 天`, tone: "due", title: `原定 ${formatDueDate(rec.due, now)}` };
  if (rec.due <= now.getTime()) return { text: "今日到期", tone: "due", title: `原定 ${formatDueDate(rec.due, now)}` };
  return { text: `下次复习 ${formatUntil(rec.due, now)}`, tone: "ok", title: formatDueDate(rec.due, now) };
}
