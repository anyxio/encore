import type { Metadata } from "next";
import localFont from "next/font/local";
import Nav from "@/components/Nav";
import "./globals.css";
import "./shell.css";

// Full variable Noto Sans (latin + IPA Extensions + wide coverage), embedded so
// canvas/WebGL text (Pixi, sigma labels) always has glyphs before first render.
const notoSans = localFont({
  src: "./fonts/NotoSans-Var.ttf",
  variable: "--font-noto",
  weight: "100 900",
  style: "normal",
  display: "swap",
  preload: true,
});

export const metadata: Metadata = {
  title: "Encore · 英语知识库",
  description: "Six-layer sentence knowledge base: study flow, spaced review, practice modes, root constellation, coverage.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" className={notoSans.variable}>
      <body>
        <div className="app-shell">
          <Nav />
          <div className="app-main">{children}</div>
        </div>
      </body>
    </html>
  );
}
