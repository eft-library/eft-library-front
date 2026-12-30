"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils/class-name";

export type GuideHeading = { id: string; title: string };

/** 긴 가이드의 목표 목차. 머리글 아래에 붙는 한 줄이고, 누르면 전체 목표가 펼쳐짐 (PC·휴대폰 같음) */
export function StoryGuideToc({ headings, label, children }: { headings: GuideHeading[]; label: string; children: ReactNode }) {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      let index = 0;
      headings.forEach(({ id }, i) => {
        const rect = nav.current?.parentElement
          ?.querySelector<HTMLElement>(`#${CSS.escape(id)}`)?.getBoundingClientRect();
        if (rect?.height && rect.top <= 140) index = i; // 높이 0 = 아직 화면에 없음
      });
      setActive(index);
    };
    const onScroll = () => { frame ||= requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [headings]);

  // 목록 안에서 지금 목표가 늘 보이게 (페이지 자체는 움직이지 않음)
  const revealActive = () => {
    const box = panel.current;
    const link = box?.querySelector<HTMLElement>("[aria-current]");
    if (box && link) box.scrollTop = link.offsetTop - box.clientHeight / 2;
  };
  useEffect(revealActive, [active, open]);

  // 바깥을 누르거나 Esc 를 누르면 닫힘
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!nav.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (headings.length < 5) return <>{children}</>;

  const list = (
    <ol className="lg:columns-2 lg:gap-4">
      {headings.map(({ id, title }, index) => (
        <li key={id} className="break-inside-avoid pb-0.5">
          <a
            href={`#${id}`}
            aria-current={index === active ? "location" : undefined}
            onClick={(event) => {
              setOpen(false);
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

              // Let the native link update the fragment, then align the visible
              // heading after the menu closes, without a long smooth scroll.
              requestAnimationFrame(() => {
                nav.current?.parentElement
                  ?.querySelector<HTMLElement>(`#${CSS.escape(id)}`)
                  ?.scrollIntoView({ block: "start", behavior: "instant" });
              });
            }}
            className={cn(
              "flex gap-2 rounded px-2 py-1.5 text-[13px] leading-snug focus-visible:outline-2 focus-visible:outline-accent",
              index === active
                ? "bg-orange-50 font-bold text-orange-700 dark:bg-orange-500/15 dark:text-orange-300"
                : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5",
            )}
          >
            <span className="w-5 shrink-0 text-right tabular-nums opacity-60">{index + 1}</span>
            <span className="min-w-0 break-words">{title}</span>
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <div>
      <nav ref={nav} aria-label={label} className="sticky top-[57px] z-20 -mx-6 mt-4 mb-3">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex h-12 w-full items-center gap-2 border-y border-orange-300 bg-orange-50 px-6 text-left text-sm shadow-[inset_4px_0_0_#f97316] dark:border-[#fb923c]/45 dark:bg-[#3b2c1f] dark:shadow-[inset_4px_0_0_#fb923c] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
        >
          <span className="shrink-0 rounded bg-orange-700 px-1.5 py-0.5 text-xs font-bold tabular-nums text-white dark:bg-[#fb923c] dark:text-[#1e2124]">{active + 1}/{headings.length}</span>
          <span className="min-w-0 flex-1 truncate font-semibold dark:text-orange-100">{headings[active]?.title}</span>
          <ChevronDown aria-hidden="true" className={cn("size-4 shrink-0 text-orange-700 transition-transform dark:text-[#fdba74]", open && "rotate-180")} />
        </button>
        {open && (
          <div ref={panel} className="absolute inset-x-0 top-full max-h-[60dvh] overflow-y-auto overscroll-contain rounded-b-lg border border-line bg-surface p-2 shadow-lg [scrollbar-width:thin]">{list}</div>
        )}
      </nav>
      {children}
    </div>
  );
}
