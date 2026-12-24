"use client";

import { SearchMatch } from "@/components/shared/search-match";
import { ClearFilterButton } from "@/components/shared/clear-filter-button";
import Image from "next/image";
import Link from "next/link";
import { useListSearchQuery } from "@/hooks/use-list-search-query";
import { Fragment, useDeferredValue, useMemo, useState } from "react";
import { Search } from "lucide-react";

import { isListAdPosition } from "@/lib/utils/list-ad-position";
import { HorizontalAdBanner } from "@/components/shared/ad-banner";
import { cn } from "@/lib/utils/class-name";
import { pickLocalizedField } from "@/lib/utils/localized-text";

import type { ItemListPageProps } from "@/features/item/types";
import type { AmmoEfficiency } from "@/types/api/item-info";

const ammoEfficiencyLabels = ["1", "2", "3", "4", "5", "6"] as const;

function getAmmoEfficiencyValues(efficiency: AmmoEfficiency) {
  return [
    efficiency.value_1,
    efficiency.value_2,
    efficiency.value_3,
    efficiency.value_4,
    efficiency.value_5,
    efficiency.value_6,
  ];
}

function getAmmoSortValues(item: ItemListPageProps["items"][number]) {
  const efficiency = item.ammo_info?.efficiency;
  const values = efficiency ? getAmmoEfficiencyValues(efficiency) : [null, null, null, null, null, null];

  return {
    classValues: [...values].reverse().map((value) => value ?? -1),
    penetration: item.ammo_info?.penetration_power ?? -1,
    damage: item.ammo_info?.damage ?? -1,
  };
}

function compareAmmoItems(
  left: ItemListPageProps["items"][number],
  right: ItemListPageProps["items"][number],
) {
  const leftValues = getAmmoSortValues(left);
  const rightValues = getAmmoSortValues(right);

  for (let index = 0; index < leftValues.classValues.length; index += 1) {
    const diff = rightValues.classValues[index] - leftValues.classValues[index];

    if (diff !== 0) {
      return diff;
    }
  }

  return (
    rightValues.penetration - leftValues.penetration ||
    rightValues.damage - leftValues.damage ||
    left.name_en.localeCompare(right.name_en)
  );
}

function getAmmoEfficiencyTone(value: number | null) {
  if (value === null) {
    return "border-gray-200 bg-gray-50 text-gray-400 dark:border-[#2a3038] dark:bg-[#20242b] dark:text-gray-500";
  }

  if (value >= 6) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300";
  }

  if (value >= 4) {
    return "border-lime-200 bg-lime-50 text-lime-700 dark:border-lime-400/30 dark:bg-lime-500/15 dark:text-lime-300";
  }

  if (value >= 2) {
    return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-300";
  }

  return "border-red-200 bg-red-50 text-red-700 dark:border-red-400/30 dark:bg-red-500/15 dark:text-red-300";
}

const LIST_STEP = 60;
const moreLabel = { ko: "더 보기", en: "Show more", ja: "もっと見る" } as const;

function getPreviewFrameSize(width: number, height: number) {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  const maxWidth = 216;
  const maxHeight = 168;
  const preferredCellSize = 36;
  const minWidth = 112;
  const minHeight = 112;

  const fitScale = Math.min(
    maxWidth / safeWidth,
    maxHeight / safeHeight,
    preferredCellSize,
  );

  const previewWidth = Math.max(
    minWidth,
    Math.round(safeWidth * fitScale),
  );
  const previewHeight = Math.max(
    minHeight,
    Math.round(safeHeight * fitScale),
  );

  return {
    width: previewWidth,
    height: previewHeight,
  };
}

export function ItemListPage({
  itemType,
  itemTabs,
  items,
  labels,
}: ItemListPageProps) {
  const [query, setQuery] = useListSearchQuery();
  const deferredQuery = useDeferredValue(query);
  const [visibleCount, setVisibleCount] = useState(LIST_STEP);
  const showAll = Boolean(deferredQuery.trim());

  const filteredItems = useMemo(() => {
    const keyword = deferredQuery.trim().toLowerCase();
    const sortedItems = itemType === "ammo" ? [...items].sort(compareAmmoItems) : items;

    if (!keyword) {
      return sortedItems;
    }

    return sortedItems.filter((item) => {
      const localizedName = String(
        pickLocalizedField(
          item as unknown as Record<string, unknown>,
          labels.locale,
          "name",
        ) ?? "",
      ).toLowerCase();

      return (
        localizedName.includes(keyword) ||
        item.name_en.toLowerCase().includes(keyword)
      );
    });
  }, [deferredQuery, itemType, items, labels.locale]);

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900 dark:bg-[#111418] dark:text-white">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700/50 dark:bg-gray-800/30">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-orange-500">
                {itemType}
              </p>
              <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
                {labels.title}
              </h1>
            </div>
          </div>
        </section>

        <HorizontalAdBanner className="my-0" />

        <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm dark:border-[#2a3038] dark:bg-[#181c21]">
          <nav className="flex gap-2 overflow-x-auto pb-1" aria-label={labels.title}>
            {itemTabs.map((tab) => {
              const isActive = tab.slug === itemType;

              return (
                <Link
                  key={tab.slug}
                  href={query ? { pathname: tab.href, query: { q: query } } : tab.href}
                  className={cn(
                    "shrink-0 rounded-md border px-3 py-2 text-sm font-bold transition",
                    isActive
                      ? "border-orange-300 bg-orange-50 text-orange-600 dark:border-orange-400/40 dark:bg-orange-400/10 dark:text-orange-300"
                      : "border-gray-200 bg-white text-gray-600 hover:border-orange-300 hover:text-orange-500 dark:border-[#2a3038] dark:bg-[#20242b] dark:text-gray-300 dark:hover:border-orange-500 dark:hover:text-orange-300",
                  )}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>
        </section>

        <section className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm dark:border-[#2a3038] dark:bg-[#181c21]">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <p role="status" className="text-sm text-gray-600 dark:text-gray-300">
              {itemTabs.find((tab) => tab.slug === itemType)?.label ?? labels.title} ·{" "}
              <span className="font-bold text-gray-900 dark:text-gray-100">
                {filteredItems.length.toLocaleString(labels.locale)}
              </span>{" "}
              / {items.length.toLocaleString(labels.locale)}
            </p>
            <div className="w-full max-w-md">
              <label className="relative block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={labels.searchPlaceholder}
                  className="h-11 w-full rounded-lg border border-gray-200 bg-white pl-10 pr-4 text-sm text-gray-900 outline-none transition focus:border-orange-400 dark:border-[#2f3742] dark:bg-[#20242b] dark:text-white dark:placeholder:text-gray-500 dark:focus:border-orange-500"
                />
              </label>
            </div>
          </div>
        </section>

        {filteredItems.length > 0 ? (
          <>
          <section className="grid gap-2 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
            {filteredItems.map((item, index) => {
              const localizedName =
                String(
                  pickLocalizedField(
                    item as unknown as Record<string, unknown>,
                    labels.locale,
                    "name",
                  ) ?? "",
                ) ||
                item.name_en;
              const keyword = deferredQuery.trim().toLowerCase();
              const showEnglishMatch = !!keyword && !localizedName.toLowerCase().includes(keyword)
                && item.name_en.toLowerCase().includes(keyword);
              const previewSize = getPreviewFrameSize(item.width, item.height);

              return (
                <Fragment key={item.id}>
                {!showAll && index < visibleCount && isListAdPosition(index, filteredItems.length, 36) && (
                  <HorizontalAdBanner placement="content" className="col-span-full my-6! sm:my-4!" />
                )}
                <Link
                  href={`/item/info/${item.normalized_name}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(!showAll && index >= visibleCount && "hidden!", "group flex h-full items-center gap-3 rounded-lg border border-gray-200 bg-white p-2.5 sm:items-stretch sm:p-4 shadow-sm transition hover:border-orange-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-orange-400 focus:ring-offset-2 dark:border-[#2a3038] dark:bg-[#181c21] dark:hover:border-orange-500 dark:focus:ring-offset-[#111418] sm:gap-5")}
                >
                  <div
                    className={cn(
                      "max-sm:size-14!",
                      "relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50 dark:border-[#2a3038] dark:bg-[#20242b]",
                    )}
                    style={{
                      width: `${previewSize.width}px`,
                      height: `${previewSize.height}px`,
                    }}
                  >
                    <Image
                      src={item.image}
                      alt={localizedName}
                      fill
                      sizes="176px"
                      className="object-contain p-1.5 sm:p-2"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <h2 className="line-clamp-2 text-sm font-semibold text-gray-900 dark:text-white">
                      <SearchMatch text={localizedName} query={deferredQuery} />
                    </h2>
                    {showEnglishMatch ? (
                      <p className="mt-1 break-words text-xs text-gray-600 dark:text-gray-300" lang="en">
                        <SearchMatch text={item.name_en} query={deferredQuery} />
                      </p>
                    ) : null}
                    <div className="mt-3 hidden flex-wrap items-center gap-2 sm:flex">
                      <span className="rounded-full bg-orange-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">
                        {itemType}
                      </span>
                    </div>
                    {itemType === "ammo" && item.ammo_info?.efficiency ? (
                      <div className="mt-1.5 sm:mt-4">
                        <div className="mb-1.5 text-[11px] max-sm:hidden font-semibold uppercase tracking-[0.12em] text-gray-500 dark:text-gray-400">
                          Armor Class
                        </div>
                        <div className="grid grid-cols-6 gap-1">
                          {getAmmoEfficiencyValues(item.ammo_info.efficiency).map((value, index) => (
                            <div
                              key={`${item.id}-efficiency-${ammoEfficiencyLabels[index]}`}
                              className={cn(
                                "flex min-w-0 flex-col items-center rounded-md border px-1.5 py-1",
                                getAmmoEfficiencyTone(value),
                              )}
                              title={`Class ${ammoEfficiencyLabels[index]}: ${value ?? "-"}`}
                            >
                              <span className="text-[9px] font-semibold leading-none opacity-70">
                                {ammoEfficiencyLabels[index]}
                              </span>
                              <span className="mt-0.5 text-xs font-bold leading-none">
                                {value ?? "-"}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </Link>
                </Fragment>
              );
            })}
          </section>
          {!showAll && visibleCount < filteredItems.length && (
            <button type="button" onClick={() => setVisibleCount((count) => count + LIST_STEP)}
              className="mx-auto flex h-11 w-full max-w-md items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white text-sm font-bold text-gray-800 hover:border-orange-400 hover:text-orange-600 focus-visible:outline-2 focus-visible:outline-accent dark:border-[#39414d] dark:bg-[#181c21] dark:text-gray-100">
              {moreLabel[labels.locale]}
              <span className="font-semibold tabular-nums text-gray-500 dark:text-gray-400">{visibleCount.toLocaleString(labels.locale)} / {filteredItems.length.toLocaleString(labels.locale)}</span>
            </button>
          )}
          </>
        ) : (
          <section className="rounded-lg border border-dashed border-gray-300 bg-white px-6 py-12 text-center shadow-sm dark:border-[#2a3038] dark:bg-[#181c21]">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {labels.noResultsLabel}
            </p>
            {items.length > 0 && deferredQuery.trim() ? (
              <div className="mt-3">
                <ClearFilterButton locale={labels.locale} value={deferredQuery.trim()} onClear={() => setQuery("")} />
              </div>
            ) : null}
          </section>
        )}
      </div>
    </main>
  );
}
