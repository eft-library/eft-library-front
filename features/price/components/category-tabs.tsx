"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils/class-name";

export interface CategoryTab {
  value: string;
  label: string;
  count: number | null;
}

/** 옆으로 넘기는 종류 줄. 넘칠 때만 좌우 단추가 나옴 */
export function CategoryTabs({ label, previousLabel, nextLabel, tabs, value, onChange }: {
  label: string;
  previousLabel: string;
  nextLabel: string;
  tabs: CategoryTab[];
  value: string;
  onChange: (value: string) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState({ left: false, right: false });

  useEffect(() => {
    const element = strip.current;
    if (!element) return;
    const update = () => setOverflow({
      left: element.scrollLeft > 1,
      right: element.scrollLeft + element.clientWidth < element.scrollWidth - 1,
    });
    const observer = new ResizeObserver(update);
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    element.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", update);
    };
  }, [tabs.length]);

  const arrow = (direction: "left" | "right") => {
    const Icon = direction === "left" ? ChevronLeft : ChevronRight;
    return (
      <button
        type="button"
        aria-label={direction === "left" ? previousLabel : nextLabel}
        onClick={() => strip.current?.scrollBy({ left: direction === "left" ? -220 : 220 })}
        className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-surface hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-accent"
      >
        <Icon size={16} aria-hidden="true" />
      </button>
    );
  };

  return (
    <div className="flex items-center gap-1">
      {overflow.left && arrow("left")}
      <div ref={strip} role="group" aria-label={label} className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none] motion-safe:scroll-smooth">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            aria-pressed={tab.value === value}
            onClick={(event) => {
              onChange(tab.value);
              event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
            }}
            className={cn(
              "shrink-0 border-b-2 px-2 py-2.5 text-sm whitespace-nowrap hover:bg-surface-elevated focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
              tab.value === value ? "border-orange-500 font-extrabold" : "border-transparent font-semibold text-gray-700 dark:text-gray-200",
            )}
          >
            {tab.label}
            {tab.count !== null && <span className="ml-1 text-xs font-semibold text-gray-600 tabular-nums dark:text-gray-300">{tab.count.toLocaleString()}</span>}
          </button>
        ))}
      </div>
      {overflow.right && arrow("right")}
    </div>
  );
}
