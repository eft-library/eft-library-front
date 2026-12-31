"use client";

import { Search } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";

import { HorizontalAdBanner } from "@/components/shared/ad-banner";
import { ClearFilterButton } from "@/components/shared/clear-filter-button";
import { CopyTextButton } from "@/components/shared/copy-text-button";
import { ListWithAds } from "@/components/shared/list-with-ads";
import { SelectMenu } from "@/components/shared/select-menu";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils/class-name";
import { formatPrice } from "@/lib/utils/format-price";
import { matchesSearchText, normalizeSearchText } from "@/lib/utils/search-text";
import type { HideoutCopy } from "../copy";
import { intlLocale } from "../format";
import { getBuyPrice, getShoppingList, type HideoutProgress, type ShoppingItem, type ShoppingScope } from "../progress";
import type { HideoutCatalog, HideoutPriceMode } from "../types";
import { card, focusRing, muted, toggle } from "../ui";
import { MaterialRow } from "./material-row";

const buyAdPositions = [40];
const noAds: number[] = [];

export const itemSorts = ["name", "need", "cost"] as const;
export type ItemSort = (typeof itemSorts)[number];
export const itemScopes: readonly ShoppingScope[] = ["remaining", "next", "total"];

export interface ItemFilters {
  query: string;
  scope: ShoppingScope;
  sort: ItemSort;
  onlyFoundInRaid: boolean;
  onlyMissing: boolean;
}

const tagGap = 4;

/** 쓰는 곳. 접었을 때는 늘 한 줄: 두 곳까지 보여 주되, 두 번째가 자리에 안 들어가면 "+N곳"에 넣음 */
function UsedIn({ name, uses, onStationChange, t }: {
  name: string;
  uses: ShoppingItem["uses"];
  onStationChange: (slug: string, level: number) => void;
  t: HideoutCopy;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [fitsSecond, setFitsSecond] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const hasSecond = uses.length > 1;

  useEffect(() => {
    const element = list.current;
    if (!element || !hasSecond || isOpen) return;
    // 안 들어가는 두 번째도 보이지 않게 그려 두고 너비를 잼
    const [first, second, more] = element.children as unknown as HTMLLIElement[];
    const measure = () => {
      // 첫 번째가 좁아져 있어도 원래 너비로 계산
      const label = first.querySelector("span");
      const cut = label ? label.scrollWidth - label.clientWidth : 0;
      const needed = first.offsetWidth + cut + tagGap + second.offsetWidth + (uses.length > 2 ? tagGap + more.offsetWidth : 0);
      setFitsSecond(needed <= element.clientWidth);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(second);
    return () => observer.disconnect();
  }, [hasSecond, isOpen, uses.length]);

  const visibleCount = isOpen ? uses.length : fitsSecond ? 2 : 1;
  const hidden = uses.length - visibleCount;
  const tag = cn("rounded border border-line px-1.5 py-0.5 text-xs whitespace-nowrap tabular-nums hover:bg-surface-elevated focus-visible:-outline-offset-2", focusRing);
  return (
    <ul ref={list} aria-label={t.usedIn} className={cn("relative flex gap-1", isOpen ? "flex-wrap" : "overflow-hidden")}>
      {(isOpen ? uses : uses.slice(0, 2)).map(({ station, level, count }, index) => (
        <li key={`${station.id}-${level}`} className={index < visibleCount ? (index ? "shrink-0" : "min-w-0") : "invisible absolute"}>
          <button type="button" onClick={() => onStationChange(station.slug, level)} className={cn(tag, "flex max-w-full bg-surface font-medium")}>
            <span className="truncate">{station.name} {t.level(level)}</span><span className="shrink-0 whitespace-pre"> · <b>{t.pieces(count)}</b></span>
          </button>
        </li>
      ))}
      {(hidden > 0 || (isOpen && hasSecond)) && (
        <li className="shrink-0">
          <button type="button" aria-expanded={isOpen} aria-label={`${name} ${t.usedIn} ${isOpen ? t.fold : t.morePlaces(hidden)}`} onClick={() => setIsOpen(!isOpen)} className={cn(tag, "block font-bold text-orange-700 dark:text-orange-300")}>
            {isOpen ? t.fold : t.morePlaces(hidden)}
          </button>
        </li>
      )}
    </ul>
  );
}

export function ItemList({ catalog, progress, priceMode, filters, onQueryChange, onFilterChange, onStationChange, onOwnedChange, disabled, locale, t }: {
  catalog: HideoutCatalog;
  progress: HideoutProgress;
  priceMode: HideoutPriceMode;
  filters: ItemFilters;
  onQueryChange: (query: string) => void;
  onFilterChange: (filters: Partial<Omit<ItemFilters, "query">>) => void;
  onStationChange: (slug: string, level: number) => void;
  onOwnedChange: (itemId: string, foundInRaid: boolean, count: number) => void;
  disabled: boolean;
  locale: Locale;
  t: HideoutCopy;
}) {
  const number = new Intl.NumberFormat(intlLocale[locale]);
  const { query, scope, sort, onlyFoundInRaid, onlyMissing } = filters;
  const list = useMemo(() => getShoppingList(catalog, progress, scope), [catalog, progress, scope]);
  const keyword = normalizeSearchText(query);
  // 개수를 바꾸는 동안에는 줄이 움직이거나 사라지지 않게, 조건을 바꿨을 때의 개수로 줄을 세움
  const orderKey = [priceMode, scope, sort, keyword, onlyFoundInRaid, onlyMissing, disabled].join(" ");
  const [order, setOrder] = useState({ key: orderKey, progress });
  if (order.key !== orderKey) setOrder({ key: orderKey, progress });
  const missingAtStart = useMemo(
    () => new Map(getShoppingList(catalog, { ...progress, items: order.progress.items }, scope).items.map(({ key, missing }) => [key, missing])),
    [catalog, order, progress, scope],
  );
  const getMissing = (entry: ShoppingItem) => missingAtStart.get(entry.key) ?? entry.missing;
  const getCost = (entry: ShoppingItem) => (getBuyPrice(entry.item, priceMode, entry.foundInRaid) ?? 0) * getMissing(entry);
  const visible = list.items
    .filter((entry) =>
      (!onlyFoundInRaid || entry.foundInRaid) &&
      (!onlyMissing || getMissing(entry) > 0 || entry.missing > 0) &&
      matchesSearchText([entry.item.name, entry.item.english], keyword))
    .sort((left, right) =>
      (sort === "cost" ? getCost(right) - getCost(left) : sort === "need" ? getMissing(right) - getMissing(left) : 0) ||
      left.item.name.localeCompare(right.item.name, locale));
  const sections = [
    { key: "raid", title: t.firSection, note: t.firNote, items: visible.filter(({ foundInRaid }) => foundInRaid) },
    { key: "buy", title: t.buySection, note: null, items: visible.filter(({ foundInRaid }) => !foundInRaid) },
  ].filter(({ items }) => items.length);
  const getCopyText = () => sections.map(({ title, items }) => [
    title,
    ...items.filter(({ missing }) => missing > 0).map(({ item, missing }) => `- ${item.name} ×${missing}`),
  ].join("\n")).join("\n\n");
  const isFiltered = Boolean(keyword) || onlyFoundInRaid || onlyMissing;

  return (
    <div className="space-y-5">
      <div className={cn(card, "z-20 space-y-2 p-3 shadow-sm md:sticky md:top-[57px]")}>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex h-10 min-w-0 flex-1 basis-full items-center sm:basis-56 gap-2 rounded-lg border border-gray-300 px-3 focus-within:outline-2 focus-within:outline-accent dark:border-white/15">
            <Search size={18} aria-hidden="true" className={cn("shrink-0", muted)} />
            <input type="text" inputMode="search" autoComplete="off" maxLength={80} aria-label={t.searchItems} placeholder={t.searchItems} value={query} onChange={(event) => onQueryChange(event.target.value)} className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-gray-500 dark:placeholder:text-gray-400" />
          </label>
          <SelectMenu size="sm" label={t.scope} value={scope} options={itemScopes.map((value) => ({ value, label: t.scopes[value] }))} onChange={(value) => onFilterChange({ scope: value as ShoppingScope })} className="h-10 flex-1 sm:w-48 sm:flex-none" />
          <SelectMenu size="sm" label={t.sort} value={sort} options={itemSorts.map((value) => ({ value, label: t.itemSorts[value] }))} onChange={(value) => onFilterChange({ sort: value as ItemSort })} className="h-10 flex-1 sm:w-44 sm:flex-none" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" aria-pressed={onlyMissing} onClick={() => onFilterChange({ onlyMissing: !onlyMissing })} className={toggle(onlyMissing)}>{t.onlyMissing}</button>
          <button type="button" aria-pressed={onlyFoundInRaid} onClick={() => onFilterChange({ onlyFoundInRaid: !onlyFoundInRaid })} className={toggle(onlyFoundInRaid)}>{t.onlyFoundInRaid}</button>
          <p aria-live="polite" className={cn("text-sm tabular-nums max-sm:sr-only", muted)}>{t.results(number.format(visible.length))}</p>
          <span className="ml-auto"><CopyTextButton locale={locale} label={t.copyList} getText={getCopyText} /></span>
        </div>
      </div>

      {list.money.length > 0 && !isFiltered && (
        <p className={cn(card, "flex flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3 text-sm sm:px-5")}>
          <span className="font-bold">{t.money}</span>
          {list.money.map(([sign, amount]) => <span key={sign} className="font-extrabold tabular-nums">{number.format(amount)} {sign}</span>)}
        </p>
      )}

      {sections.length ? sections.map(({ key, title, note, items }, index) => (
        <Fragment key={key}>
        {index > 0 && <HorizontalAdBanner placement="content" />}
        <section aria-label={title}>
          <h2 className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight">
            {title}
            <span className="rounded-md bg-gray-200/80 px-2 py-0.5 text-xs font-bold text-gray-600 tabular-nums dark:bg-white/10 dark:text-gray-300">{items.length}</span>
            <span aria-hidden="true" className="h-px flex-1 bg-line" />
          </h2>
          {note && <p className={cn("mt-1 text-sm", muted)}>{note}</p>}
          <ListWithAds items={items} after={key === "buy" ? buyAdPositions : noAds}>
            {(rows, part) => <ul className={cn("grid gap-2 lg:grid-cols-2", part ? "mt-2" : "mt-3")}>{rows.map((entry) => {
              const price = getBuyPrice(entry.item, priceMode, entry.foundInRaid);
              return (
                <MaterialRow
                  key={entry.key}
                  item={entry.item}
                  total={entry.total}
                  owned={entry.owned}
                  query={query}
                  note={price === null ? null : `${t.each(formatPrice(price, locale))}${entry.missing > 1 ? ` · ${t.pieces(entry.missing)} ${formatPrice(price * entry.missing, locale)}` : ""}`}
                  disabled={disabled}
                  onChange={(count) => onOwnedChange(entry.item.id, entry.foundInRaid, count)}
                  detail={(
                    <UsedIn name={entry.item.name} uses={entry.uses} onStationChange={onStationChange} t={t} />
                  )}
                  t={t}
                />
              );
            })}</ul>}
          </ListWithAds>
        </section>
        </Fragment>
      )) : (
        <div className={cn(card, "px-4 py-12 text-center")}>
          <p className="font-semibold">{isFiltered ? t.emptyItems : t.nothingLeft}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {query.trim() && <ClearFilterButton locale={locale} value={query.trim()} onClear={() => onQueryChange("")} />}
            {onlyMissing && <ClearFilterButton locale={locale} label={t.onlyMissing} onClear={() => onFilterChange({ onlyMissing: false })} />}
            {onlyFoundInRaid && <ClearFilterButton locale={locale} label={t.onlyFoundInRaid} onClear={() => onFilterChange({ onlyFoundInRaid: false })} />}
          </div>
        </div>
      )}
    </div>
  );
}
