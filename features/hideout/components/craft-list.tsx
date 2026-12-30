"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";

import { ClearFilterButton } from "@/components/shared/clear-filter-button";
import { ListWithAds } from "@/components/shared/list-with-ads";
import { SelectMenu } from "@/components/shared/select-menu";
import { intelligenceCenterDiscount } from "@/features/price/selling";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils/class-name";
import { matchesSearchText, normalizeSearchText } from "@/lib/utils/search-text";
import type { HideoutCopy } from "../copy";
import { getAllCrafts, getCraftProfit, withBitcoinCards } from "../crafts";
import { intlLocale } from "../format";
import { bitcoinCardsId, getBitcoinCards, getBuiltLevel, type HideoutProgress } from "../progress";
import type { HideoutCatalog, HideoutPriceMode } from "../types";
import { card, muted, plainButton, toggle } from "../ui";
import { CraftCard, CraftListHeader } from "./craft-card";

const pageSize = 30;
const adPositions = [10, 35];
export const craftSorts = ["hourly", "profit", "time", "name"] as const;
export type CraftSort = (typeof craftSorts)[number];

export interface CraftFilters {
  query: string;
  station: string | null;
  sort: CraftSort;
  onlyAvailable: boolean;
}

export function CraftList({ catalog, progress, priceMode, hasDiscount, isDiscountFixed, onDiscountChange, onOwnedChange, disabled, filters, onQueryChange, onFilterChange, locale, t }: {
  catalog: HideoutCatalog;
  progress: HideoutProgress;
  priceMode: HideoutPriceMode;
  hasDiscount: boolean;
  /** 정보 수집 시설 3레벨을 지은 것으로 표시해서 할인이 저절로 켜진 상태 */
  isDiscountFixed: boolean;
  onDiscountChange: (enabled: boolean) => void;
  onOwnedChange: (itemId: string, foundInRaid: boolean, count: number) => void;
  disabled: boolean;
  filters: CraftFilters;
  onQueryChange: (query: string) => void;
  onFilterChange: (filters: Partial<Omit<CraftFilters, "query">>) => void;
  locale: Locale;
  t: HideoutCopy;
}) {
  const number = new Intl.NumberFormat(intlLocale[locale]);
  const { stations, items } = catalog;
  const { query, station: stationSlug, sort, onlyAvailable } = filters;
  const keyword = normalizeSearchText(query);
  const filterKey = `${keyword} ${stationSlug} ${sort} ${onlyAvailable}`;
  const [shown, setShown] = useState({ key: filterKey, count: pageSize });
  const count = shown.key === filterKey ? shown.count : pageSize;

  const bitcoinCards = getBitcoinCards(progress);
  // 그래픽 카드 수를 바꾸는 동안 비트코인 줄이 움직이지 않게, 조건을 바꿨을 때의 카드 수로 줄을 세움
  const orderKey = [filterKey, priceMode, hasDiscount, disabled].join(" ");
  const [order, setOrder] = useState({ key: orderKey, cards: bitcoinCards });
  if (order.key !== orderKey) setOrder({ key: orderKey, cards: bitcoinCards });

  const crafts = useMemo(
    () => getAllCrafts(stations).map((base) => ({ entry: withBitcoinCards(base, bitcoinCards), ordered: withBitcoinCards(base, order.cards).craft })).map(({ entry, ordered }) => ({
      entry,
      profit: getCraftProfit(entry.craft, items, priceMode, hasDiscount ? intelligenceCenterDiscount : 0),
      order: { seconds: ordered.seconds, ...getCraftProfit(ordered, items, priceMode, hasDiscount ? intelligenceCenterDiscount : 0) },
      names: [entry.craft.itemId, ...entry.craft.needs.map(({ itemId }) => itemId)].flatMap((id) => [items[id].name, items[id].english]),
    })),
    [bitcoinCards, hasDiscount, items, order.cards, priceMode, stations],
  );
  const hasPrices = Object.values(items).some(({ prices }) => prices !== null);
  const visible = crafts
    .filter(({ entry, names }) =>
      (!stationSlug || entry.station.slug === stationSlug) &&
      (!onlyAvailable || getBuiltLevel(entry.station, progress.built) >= entry.level) &&
      matchesSearchText(names, keyword))
    .sort((left, right) => {
      const byName = items[left.entry.craft.itemId].name.localeCompare(items[right.entry.craft.itemId].name, locale);
      if (sort === "time") return left.order.seconds - right.order.seconds || byName;
      if (sort === "name") return byName;
      const field = sort === "profit" ? "profit" : "hourly";
      return (right.order[field] ?? -Infinity) - (left.order[field] ?? -Infinity) || byName;
    });
  const stationOptions = [
    { value: "", label: t.allStations },
    ...stations.filter(({ levels }) => levels.some((level) => level.crafts.length)).map(({ slug, name }) => ({ value: slug, label: name })),
  ];

  return (
    <div className="space-y-3">
      <p className={cn("px-1 text-sm", muted)}>{t.craftNote}</p>
      <div className={card}>
      <div className="z-20 rounded-t-xl border-b border-line bg-surface md:sticky md:top-[57px]">
        <div className="space-y-2 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex h-10 min-w-0 flex-1 basis-full items-center sm:basis-60 gap-2 rounded-lg border border-gray-300 px-3 focus-within:outline-2 focus-within:outline-accent dark:border-white/15">
            <Search size={16} aria-hidden="true" className={cn("shrink-0", muted)} />
            <input type="text" inputMode="search" autoComplete="off" maxLength={80} aria-label={t.searchCrafts} placeholder={t.searchCrafts} value={query} onChange={(event) => onQueryChange(event.target.value)} className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-gray-500 dark:placeholder:text-gray-400" />
          </label>
          <SelectMenu size="sm" label={t.allStations} value={stationSlug ?? ""} options={stationOptions} onChange={(value) => onFilterChange({ station: value || null })} className="h-10 flex-1 sm:w-44 sm:flex-none" />
          <SelectMenu size="sm" label={t.sort} value={sort} options={craftSorts.map((value) => ({ value, label: t.craftSorts[value] }))} onChange={(value) => onFilterChange({ sort: value as CraftSort })} className="h-10 flex-1 sm:w-52 sm:flex-none" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" aria-pressed={onlyAvailable} onClick={() => onFilterChange({ onlyAvailable: !onlyAvailable })} className={toggle(onlyAvailable)}>{t.onlyAvailable}</button>
          <button type="button" aria-pressed={hasDiscount} disabled={isDiscountFixed} onClick={() => onDiscountChange(!hasDiscount)} className={toggle(hasDiscount)}>{t.discount}</button>
          <p aria-live="polite" className={cn("ml-auto text-sm tabular-nums max-sm:sr-only", muted)}>{t.results(number.format(visible.length))}</p>
        </div>
        </div>
        {visible.length > 0 && <CraftListHeader hasPrices={hasPrices} className="border-t" t={t} />}
      </div>

      {visible.length ? (
        <>
          <ListWithAds items={visible.slice(0, count)} after={adPositions}>
            {(rows, part) => <div className={part ? "border-t border-line" : undefined}>{rows.map(({ entry, profit }) => (
              <CraftCard key={entry.craft.id} entry={entry} profit={profit} items={items} query={query} showStation hasPrices={hasPrices} bitcoinCards={bitcoinCards} onBitcoinCardsChange={disabled ? undefined : (cards) => onOwnedChange(bitcoinCardsId, false, cards)} locale={locale} t={t} />
            ))}</div>}
          </ListWithAds>
          {visible.length > count && (
            <div className="border-t border-line p-3">
              <button type="button" onClick={() => setShown({ key: filterKey, count: count + pageSize })} className={cn(plainButton, "h-11 w-full")}>
                {t.moreCrafts(number.format(Math.min(pageSize, visible.length - count)))}
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="px-4 py-12 text-center">
          <p className="font-semibold">{t.noCrafts}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {query.trim() && <ClearFilterButton locale={locale} value={query.trim()} onClear={() => onQueryChange("")} />}
            {stationSlug && <ClearFilterButton locale={locale} label={stationOptions.find(({ value }) => value === stationSlug)?.label} onClear={() => onFilterChange({ station: null })} />}
            {onlyAvailable && <ClearFilterButton locale={locale} label={t.onlyAvailable} onClear={() => onFilterChange({ onlyAvailable: false })} />}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
