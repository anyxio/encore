// Date/time formatting for scheduling UI. All helpers are local-time and pure.
const MIN = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

const pad = (n: number) => String(n).padStart(2, "0");

/** Local calendar day key, e.g. "2026-12-05". */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Local end of the given day (23:59:59.999). */
export function endOfDay(d: Date): Date {
  const e = new Date(d);
  e.setHours(23, 59, 59, 999);
  return e;
}

function startOfDay(d: Date): number {
  const s = new Date(d);
  s.setHours(0, 0, 0, 0);
  return s.getTime();
}

function trimZero(s: string): string {
  return s.replace(/\.0$/, "");
}

/**
 * Human interval from `now` to `due` (epoch ms), e.g. "10 分钟后", "明天",
 * "3 天后", "2.5 个月后". Used for rating previews and the next-review marker.
 */
export function formatUntil(due: number, now: Date): string {
  const diff = due - now.getTime();
  if (diff <= 0) return "现在";
  if (diff < MIN) return "不到 1 分钟后";
  if (diff < HOUR) return `${Math.round(diff / MIN)} 分钟后`;
  if (startOfDay(new Date(due)) === startOfDay(now)) return `${Math.max(1, Math.round(diff / HOUR))} 小时后`;
  // Calendar-day distance (rounded so DST 23h/25h days still count as one day).
  const dayDiff = Math.round((startOfDay(new Date(due)) - startOfDay(now)) / DAY);
  if (dayDiff === 1) return "明天";
  const days = Math.max(1, Math.ceil(diff / DAY));
  if (days < 30) return `${days} 天后`;
  if (days < 365) return `${trimZero((days / 30.44).toFixed(1))} 个月后`;
  return `${trimZero((days / 365.25).toFixed(1))} 年后`;
}

/** Exact due moment for tooltips and summaries: "12月8日 14:30" or "2027年3月2日". */
export function formatDueDate(due: number, now: Date): string {
  const d = new Date(due);
  const md = `${d.getMonth() + 1}月${d.getDate()}日`;
  if (d.getFullYear() !== now.getFullYear()) return `${d.getFullYear()}年${md}`;
  return `${md} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Overdue days for an already-due card: "逾期 3 天" (empty string when < 1 day). */
export function overdueDays(due: number, now: Date): number {
  const days = Math.round((startOfDay(now) - startOfDay(new Date(due))) / DAY);
  return days > 0 ? days : 0;
}

/** Duration as "3分12秒" / "12秒" / "1小时5分". */
export function formatDuration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}小时${m}分`;
  if (m > 0) return `${m}分${pad(sec)}秒`;
  return `${sec}秒`;
}
