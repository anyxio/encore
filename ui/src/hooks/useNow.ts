"use client";

import { useEffect, useState } from "react";

/**
 * `new Date()` that refreshes on an interval, for due counts and next-review
 * labels that would otherwise go stale on a long-lived tab.
 */
export function useNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(t);
  }, [intervalMs]);
  return now;
}
