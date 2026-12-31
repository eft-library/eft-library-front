"use client";

import { Check, Hammer, Lock } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils/class-name";
import type { HideoutCopy } from "../copy";
import { getBuildStatus, getBuiltLevel, type BuildStatus, type HideoutProgress } from "../progress";
import type { HideoutStation } from "../types";
import { card, focusRing, muted, segment, segmentGroup } from "../ui";
import { StationIcon } from "./station-icon";

const statusIcons = { done: Check, buildable: Hammer, ready: Hammer, blocked: Lock };
const statusColors: Record<BuildStatus, string> = {
  done: "text-emerald-600 dark:text-emerald-400",
  buildable: "text-emerald-600 dark:text-emerald-400",
  ready: "text-orange-700 dark:text-orange-300",
  blocked: "text-gray-400 dark:text-gray-500",
};
const filters = ["all", "buildable", "ready", "done"] as const;
export type StationFilter = (typeof filters)[number];

/** 한 줄에 안 들어가는 영어·일본어 이름은 글자를 줄여서 상자 크기를 똑같이 유지 */
function isLongName(name: string) {
  return /[ぁ-ヿ]/.test(name) ? name.length > 8 : /^[\x20-\x7e]+$/.test(name) && name.length > 18;
}

/** 레벨 수만큼의 작은 칸. 지은 만큼 채움 */
function LevelPips({ built, max }: { built: number; max: number }) {
  return (
    <span aria-hidden="true" className="mt-1.5 flex gap-0.5">
      {Array.from({ length: max }, (_, index) => (
        <span key={index} className={cn("h-1.5 min-w-0 flex-1 rounded-sm", index < built ? "bg-accent" : "bg-gray-300 dark:bg-white/15")} />
      ))}
    </span>
  );
}

export function StationList({ stations, progress, selected, filter, onFilterChange, onSelect, t }: {
  stations: HideoutStation[];
  progress: HideoutProgress;
  selected: string;
  filter: StationFilter;
  onFilterChange: (filter: StationFilter) => void;
  onSelect: (slug: string) => void;
  t: HideoutCopy;
}) {
  const strip = useRef<HTMLUListElement>(null);
  const [lastSelected, setLastSelected] = useState<string | null>(null);
  const withStatus = stations.map((station) => ({ station, status: getBuildStatus(station, stations, progress), level: getBuiltLevel(station, progress.built) }));
  const visible = withStatus.filter(({ status }) => filter === "all" || status === filter);
  const count = (status: BuildStatus) => withStatus.filter((entry) => entry.status === status).length;

  // 휴대폰의 가로 목록에서 고른 시설이 화면 밖에 있으면 보이게 함
  useEffect(() => {
    const list = strip.current;
    const tile = list?.querySelector<HTMLElement>("[aria-current]");
    if (list && tile && list.scrollWidth > list.clientWidth) {
      list.scrollTo({ left: tile.offsetLeft - (list.clientWidth - tile.offsetWidth) / 2, behavior: lastSelected ? "smooth" : "instant" });
    }
    setLastSelected(selected);
  }, [lastSelected, selected]);

  return (
    <nav aria-label={t.stationList} className={cn(card, "min-w-0 scroll-mt-[73px] p-3")}>
      <div role="group" aria-label={t.stationList} className={cn(segmentGroup, "mb-3 flex w-full lg:w-auto lg:max-w-xl")}>
        {filters.map((value) => {
          const Icon = value === "all" ? null : statusIcons[value];
          return (
          <button key={value} type="button" aria-pressed={filter === value} onClick={() => onFilterChange(value)} className={cn(segment(filter === value), "inline-flex flex-auto items-center justify-center gap-1 px-1 max-[350px]:text-xs sm:px-3")}>
            {Icon && value !== "all" && <Icon size={16} strokeWidth={2.5} aria-hidden="true" className={cn("shrink-0 max-sm:hidden", statusColors[value])} />}
            {t.filters[value]} <span className="text-xs tabular-nums">{value === "all" ? stations.length : count(value)}</span>
          </button>
          );
        })}
      </div>
      {visible.length ? (
        <ul ref={strip} className="relative grid snap-x auto-cols-[136px] grid-flow-col grid-rows-2 gap-2 overflow-x-auto pb-1 [scrollbar-width:thin] lg:auto-cols-auto lg:grid-flow-row lg:grid-cols-7 lg:grid-rows-none lg:overflow-visible lg:pb-0 xl:grid-cols-9">
          {visible.map(({ station, status, level }) => {
            const Icon = statusIcons[status];
            const isSelected = station.slug === selected;
            const max = station.levels.length;
            return (
              <li key={station.id} className="min-w-0 snap-start">
                <a
                  href={`/hideout/${station.slug}`}
                  aria-current={isSelected ? "true" : undefined}
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
                    event.preventDefault();
                    onSelect(station.slug);
                  }}
                  className={cn(
                    "flex flex-col rounded-lg border px-2 py-2",
                    focusRing,
                    isSelected ? "border-orange-400 bg-orange-50 dark:border-orange-400/60 dark:bg-orange-400/10" : "border-line hover:bg-surface-elevated",
                  )}
                >
                  <span className={cn("flex items-center gap-1.5 text-xs font-semibold tabular-nums", muted)}>
                    <StationIcon id={station.id} size={44} className={level ? "text-orange-600 dark:text-orange-300" : "text-gray-400 dark:text-gray-500"} />
                    <span className="ml-auto"><span className="sr-only">{t.levels} </span>{t.levelOf(level, max)}</span>
                    <Icon size={16} strokeWidth={2.5} aria-label={t.status[status]} className={cn("shrink-0", statusColors[status])} />
                  </span>
                  <span title={station.name} className={cn("mt-1.5 truncate font-bold tracking-tight", isLongName(station.name) ? "text-[11px]" : "text-[13px]", "leading-4")}>{station.name}</span>
                  <LevelPips built={level} max={max} />
                </a>
              </li>
            );
          })}
        </ul>
      ) : <p className={cn("py-6 text-center text-sm", muted)}>{t.noStations}</p>}
    </nav>
  );
}
