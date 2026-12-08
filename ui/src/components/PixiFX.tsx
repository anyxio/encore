"use client";

// Pixi effect layer: ambient drifting dust + "burst" sparks fired from DOM UI
// via window CustomEvent("kb:burst", { detail: { x, y } }). The text UI stays
// in the DOM for crisp mixed EN/zh/IPA rendering; Pixi owns motion & sparkle.
import { Application as PixiApplication } from "@pixi/react";
import { type Application, Container, Graphics, type ColorSource } from "pixi.js";
import { useFontsReady } from "@/hooks/useFontsReady";

const DUST_N = 34;
const SPARK_N = 26;

type Spark = { g: Graphics; vx: number; vy: number; life: number; max: number };
type Dust = { g: Graphics; vx: number; vy: number };

function cssColor(name: string, fallback: string): ColorSource {
  if (typeof window === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function makeDot(color: ColorSource, r: number, alpha: number): Graphics {
  const g = new Graphics();
  g.circle(0, 0, r).fill({ color, alpha });
  return g;
}

export default function PixiFX() {
  const fontsReady = useFontsReady();
  if (!fontsReady) return null;

  const onInit = (app: Application) => {
    const dustColor = cssColor("--series-1", "#2a78d6");
    const sparkColors: ColorSource[] = [dustColor, cssColor("--series-2", "#1baf7a"), "#eda100"];

    const dustLayer = new Container();
    const sparkLayer = new Container();
    app.stage.addChild(dustLayer, sparkLayer);

    const dust: Dust[] = [];
    const { width, height } = app.screen;
    for (let i = 0; i < DUST_N; i++) {
      const g = makeDot(dustColor, 1.2 + Math.random() * 2.2, 0.06 + Math.random() * 0.12);
      g.x = Math.random() * width;
      g.y = Math.random() * height;
      dustLayer.addChild(g);
      dust.push({ g, vx: (Math.random() - 0.5) * 0.08, vy: -0.04 - Math.random() * 0.1 });
    }

    const sparks: Spark[] = [];
    const fire = (x: number, y: number) => {
      const color = sparkColors[Math.floor(Math.random() * sparkColors.length)];
      for (let i = 0; i < SPARK_N; i++) {
        const a = (Math.PI * 2 * i) / SPARK_N + Math.random() * 0.5;
        const speed = 1.6 + Math.random() * 3.4;
        const g = makeDot(color, 1.5 + Math.random() * 2, 0.9);
        g.x = x;
        g.y = y;
        sparkLayer.addChild(g);
        sparks.push({ g, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 0.6, life: 1, max: 44 + Math.random() * 22 });
      }
    };

    const onBurst = (e: Event) => {
      const d = (e as CustomEvent<{ x?: number; y?: number }>).detail ?? {};
      fire(d.x ?? app.screen.width / 2, d.y ?? app.screen.height / 2);
    };
    window.addEventListener("kb:burst", onBurst);

    app.ticker.add(() => {
      const { width: w, height: h } = app.screen;
      for (const d of dust) {
        d.g.x += d.vx;
        d.g.y += d.vy;
        if (d.g.y < -6) d.g.y = h + 6;
        if (d.g.x < -6) d.g.x = w + 6;
        if (d.g.x > w + 6) d.g.x = -6;
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.g.x += s.vx;
        s.g.y += s.vy;
        s.vy += 0.05;
        s.vx *= 0.97;
        s.vy *= 0.97;
        s.life -= 1 / s.max;
        s.g.alpha = Math.max(0, s.life);
        if (s.life <= 0) {
          s.g.destroy();
          sparks.splice(i, 1);
        }
      }
    });

    const cleanup = () => window.removeEventListener("kb:burst", onBurst);
    (app as unknown as { __kbCleanup?: () => void }).__kbCleanup = cleanup;
  };

  return (
    <div className="fx-canvas" aria-hidden>
      <PixiApplication
        backgroundAlpha={0}
        resizeTo={typeof window !== "undefined" ? window : undefined}
        antialias
        className="fx-canvas-inner"
        onInit={onInit}
      />
    </div>
  );
}
