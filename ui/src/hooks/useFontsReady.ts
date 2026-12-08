"use client";

import { useEffect, useState } from "react";

/**
 * True once document.fonts has finished loading, so canvas/WebGL layers
 * (Pixi text, sigma labels) render with the embedded Noto Sans glyphs
 * (incl. IPA Extensions) instead of a fallback-metriced first paint.
 */
export function useFontsReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    const done = () => alive && setReady(true);
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(done).catch(done);
    } else {
      done();
    }
    return () => {
      alive = false;
    };
  }, []);
  return ready;
}
