// Choosing the sentences of a practice session: due cards first, then cards
// never studied, then the rest — shuffled afresh each time, with the previous
// session's sentences last so "再来一组" brings new material.

import { endOfDay } from "@/lib/srs/format";
import type { StoredCard } from "@/lib/srs/types";
import { shuffle } from "./random";

export function pickQueue(
  ids: readonly string[],
  cards: Record<string, StoredCard>,
  size: number,
  now: Date,
  recent: Iterable<string> = []
): string[] {
  const limit = endOfDay(now).getTime();
  const last = new Set(recent);
  const due: { id: string; at: number }[] = [];
  const fresh: string[] = [];
  const rest: string[] = [];
  for (const id of ids) {
    const rec = cards[id];
    if (!rec) fresh.push(id);
    else if (rec.due <= limit) due.push({ id, at: rec.due });
    else rest.push(id);
  }
  due.sort((a, b) => a.at - b.at);
  const rotate = (list: string[]) => [...list.filter((id) => !last.has(id)), ...list.filter((id) => last.has(id))];
  const seed = Math.floor(Math.random() * 0x7fffffff);
  return [...due.map((d) => d.id), ...shuffle(rotate(fresh), seed), ...shuffle(rotate(rest), seed + 1)].slice(0, Math.max(0, size));
}
