"use client";

import { useSyncExternalStore } from "react";
import { getSnapshot, getServerSnapshot, subscribe } from "@/lib/player";

/** Which clip is playing / failed to load, shared by all AudioButtons. */
export function useAudio() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
