"use client";

// Practice preferences from localStorage. Defaults are shown until the stored
// value has been read (right after mount); every change is written straight back.
import { useCallback, useEffect, useState } from "react";
import { DEFAULT_PREFS, PREFS_KEY, loadPrefs, serializePrefs } from "@/lib/practice/prefs";
import type { PracticePrefs } from "@/lib/practice/prefs";

export function usePracticePrefs(): { prefs: PracticePrefs; set: (patch: Partial<PracticePrefs>) => void } {
  const [prefs, setPrefs] = useState<PracticePrefs>(DEFAULT_PREFS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(PREFS_KEY);
    } catch {
      raw = null; // storage disabled: keep the defaults for this tab
    }
    setPrefs(loadPrefs(raw));
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(PREFS_KEY, serializePrefs(prefs));
    } catch {
      // storage full or disabled: the choice still applies for this tab
    }
  }, [prefs, loaded]);

  const set = useCallback((patch: Partial<PracticePrefs>) => setPrefs((p) => ({ ...p, ...patch })), []);
  return { prefs, set };
}
