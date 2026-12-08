"use client";

// Sidebar navigation: study modes first, then the reference pages. Links carry
// the active study filter in their query string so it survives switching modes.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useNow } from "@/hooks/useNow";
import { useSrsStore } from "@/hooks/useSrs";
import { useStudyFilter } from "@/hooks/useStudyFilter";
import { withFilter } from "@/lib/filter";
import { endOfDay } from "@/lib/srs/format";

interface NavLink {
  href: string;
  label: string;
}

const STUDY_LINKS: NavLink[] = [
  { href: "/", label: "句卡流" },
  { href: "/review", label: "到期复习" },
  { href: "/listen", label: "听音辨义" },
  { href: "/dictation", label: "听写" },
  { href: "/cloze", label: "挖空填空" },
  { href: "/collocation", label: "搭配纠错" },
];

const REF_LINKS: NavLink[] = [
  { href: "/graph", label: "词根星座图" },
  { href: "/coverage", label: "数据总览" },
];

/** Cards due by the end of today, across all domains (the review page scopes by filter). */
function DueBadge() {
  const srs = useSrsStore();
  const now = useNow();
  if (!srs.ready) return null;
  const limit = endOfDay(now).getTime();
  let n = 0;
  for (const c of Object.values(srs.cards)) if (c.due <= limit) n += 1;
  return n > 0 ? <span className="nav-count" title="今日到期（全部领域）">{n}</span> : null;
}

export default function Nav() {
  const pathname = usePathname();
  const { qs } = useStudyFilter();

  const render = (l: NavLink) => {
    const active = pathname === l.href;
    return (
      <Link
        key={l.href}
        href={withFilter(l.href, qs)}
        // prefetch={false}: / still ships the sentence id index (~170KB of RSC);
        // /graph has nothing to prefetch (its data is fetched on mount).
        prefetch={false}
        className={`nav-link${active ? " active" : ""}`}
        aria-current={active ? "page" : undefined}
      >
        <span>{l.label}</span>
        {l.href === "/review" ? <DueBadge /> : null}
      </Link>
    );
  };

  return (
    <aside className="sidebar">
      <Link className="brand" href={withFilter("/", qs)} prefetch={false}>
        EN·KB
      </Link>
      <nav className="nav-group" aria-label="学习模式">
        <span className="nav-group-title">学习模式</span>
        {STUDY_LINKS.map(render)}
      </nav>
      <nav className="nav-group" aria-label="参考">
        <span className="nav-group-title">参考</span>
        {REF_LINKS.map(render)}
      </nav>
    </aside>
  );
}
