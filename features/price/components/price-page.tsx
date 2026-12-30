"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Search, Star, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";

import { HorizontalAdBanner } from "@/components/shared/ad-banner";
import { ClearFilterButton } from "@/components/shared/clear-filter-button";
import { ListWithAds } from "@/components/shared/list-with-ads";
import { SelectMenu } from "@/components/shared/select-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { getRankCategoryGroup, rankCategoryGroups } from "@/features/rank/categories";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import { useListSearchQuery } from "@/hooks/use-list-search-query";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils/class-name";
import { replaceQueryParams } from "@/lib/utils/replace-query-params";
import { normalizeSearchText } from "@/lib/utils/search-text";
import type { PriceMode } from "@/types/api/price";
import { priceCopy } from "../copy";
import { fetchPriceDetail, fetchPriceIndex, fetchPricePage, toIndexItem, type PriceDetailItem, type PriceIndexItem } from "../data";
import { useFitHeight } from "../hooks/use-fit-height";
import { usePriceFavorites } from "../hooks/use-price-favorites";
import { usePriceSeason } from "../hooks/use-price-season";
import { comparePriceItems, createPriceSearchEntries, getPriceSort, getSearchRank, priceSorts, type PriceSort } from "../search";
import { getPriceMode, getPricePage, priceModeParam, pricePageParam, priceViewStorageKey } from "../url-filters";
import { CategoryTabs } from "./category-tabs";
import { PriceDetail } from "./price-detail";
import { PriceListHeader, PriceRow } from "./price-row";
import { SeasonSelect } from "./season-select";

const pageSize = 40;
const adPositions = [15, 45];
const intlLocale: Record<Locale, string> = { ko: "ko-KR", en: "en-US", ja: "ja-JP" };
const card = "rounded-xl border border-line bg-surface";
// 많이 찾는 종류부터. 여기 없는 묶음이 생기면 뒤에 붙음
const groupOrder = ["Barter item", "Key", "Ammo", "Weapon", "Weapon parts", "Sights", "Armor", "Gear", "Container", "Meds", "Food and drink", "Other"];
const categoryGroups = [...rankCategoryGroups].sort((left, right) => (groupOrder.indexOf(left.value) + 1 || 99) - (groupOrder.indexOf(right.value) + 1 || 99));

function useDebounced(value: string, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [delay, value]);
  return debounced;
}

export function PricePage({ locale }: { locale: Locale }) {
  const t = priceCopy[locale];
  const number = useMemo(() => new Intl.NumberFormat(intlLocale[locale]), [locale]);
  const params = useSearchParams();
  const isDesktop = useIsDesktop();
  const input = useRef<HTMLInputElement>(null);
  const aside = useRef<HTMLElement>(null);
  const openedDialog = useRef(false);

  const mode = getPriceMode(params.get("mode"));
  const requestedSeason = params.get("season");
  const requestedItem = params.get("item");
  const requestedSort = getPriceSort(params.get("sort"));
  const onlyFavorites = params.get("favorites") === "1";
  const page = getPricePage(params.get("page"));
  const category = categoryGroups.find(({ value }) => value === params.get("category"))?.value ?? null;
  const [query, setQuery] = useListSearchQuery({
    maxLength: 80,
    write: (values) => replaceQueryParams({ ...values, page: null, item: null }, { clearHash: true }),
  });
  const { favorites, toggleFavorite } = usePriceFavorites();
  const season = usePriceSeason();
  const isPastSeason = mode === "pvp-season" && season.data?.some(({ id, is_current }) => id === season.seasonId && !is_current) === true;

  const filter = (values: Record<string, string | null>) => replaceQueryParams({ ...values, page: null, item: null }, { clearHash: true });
  const changeMode = (next: PriceMode) => replaceQueryParams({ mode: priceModeParam(next), page: null });

  useEffect(() => {
    const view = new URLSearchParams({ mode });
    if (requestedSeason) view.set("season", requestedSeason);
    try {
      localStorage.setItem(priceViewStorageKey, view.toString());
    } catch {
      // The URL still stores the current view when browser storage is unavailable.
    }
  }, [mode, requestedSeason]);

  // "/" 를 누르면 바로 검색
  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, dialog, [contenteditable]")) return;
      event.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  const index = useQuery({ queryKey: ["price-index"], queryFn: fetchPriceIndex, enabled: !isPastSeason });
  const isRemote = isPastSeason || index.isError;
  const remoteWord = useDebounced(query.trim(), 300);
  const remote = useInfiniteQuery({
    queryKey: ["price-remote", isPastSeason ? season.seasonId : "current", remoteWord],
    queryFn: ({ pageParam }) => fetchPricePage(pageParam, remoteWord, isPastSeason ? season.seasonId : undefined),
    initialPageParam: 1,
    getNextPageParam: ({ current_page, max_pages }) => (current_page < max_pages ? current_page + 1 : undefined),
    enabled: isRemote,
  });
  const remoteItems = useMemo(() => remote.data?.pages.flatMap(({ data }) => data.map(toIndexItem)) ?? [], [remote.data]);

  const keyword = useDeferredValue(normalizeSearchText(query));
  const entries = useMemo(() => createPriceSearchEntries(index.data ?? [], locale), [index.data, locale]);
  const matched = useMemo(() => entries.flatMap((entry) => {
    if (onlyFavorites && !favorites.has(entry.item.id)) return [];
    const rank = keyword ? getSearchRank(entry, keyword) : 0;
    return rank === null ? [] : [{ item: entry.item, rank, group: getRankCategoryGroup(entry.item.category ?? "") }];
  }), [entries, favorites, keyword, onlyFavorites]);
  const counts = useMemo(() => {
    const result = new Map<string, number>();
    for (const { group } of matched) result.set(group, (result.get(group) ?? 0) + 1);
    return result;
  }, [matched]);
  const listed = useMemo(() => {
    const sort = requestedSort ?? "slot";
    const byRelevance = Boolean(keyword) && !requestedSort;
    return matched
      .filter(({ group }) => !category || group === category)
      .sort((left, right) => (byRelevance ? left.rank - right.rank : 0) || comparePriceItems(left.item, right.item, sort, mode, locale))
      .map(({ item }) => item);
  }, [category, keyword, locale, matched, mode, requestedSort]);

  const items = isRemote ? remoteItems : listed.slice(0, page * pageSize);
  const total = isRemote ? remote.data?.pages[0]?.total_count ?? 0 : listed.length;
  const isLoading = isRemote ? remote.isPending : index.isPending;
  const isError = isRemote && remote.isError;

  // 주소에 고른 아이템이 없으면 PC 에서는 목록 첫 아이템을 바로 보여 줌
  const requested = requestedItem
    ? (isRemote ? remoteItems : index.data)?.find(({ normalized_name }) => normalized_name === requestedItem) ?? null
    : null;
  const selected: PriceIndexItem | null = requested ?? (isDesktop ? items[0] ?? null : null);
  const remoteDetail = isRemote ? remoteItems.find(({ id }) => id === selected?.id) : undefined;
  const detailQuery = useQuery({
    queryKey: ["price-detail", selected?.normalized_name],
    queryFn: () => {
      if (!selected) throw new Error("No price item selected");
      return fetchPriceDetail(selected);
    },
    enabled: !isRemote && selected !== null,
  });
  const detail: PriceDetailItem | undefined = remoteDetail ?? detailQuery.data;
  const updatedAt = index.data?.[0]?.prices.pvp?.update_time ?? null;

  const selectItem = useCallback((item: PriceIndexItem) => {
    const url = new URL(window.location.href);
    url.searchParams.set("item", item.normalized_name);
    url.hash = "";
    if (isDesktop) {
      window.history.replaceState(null, "", url);
    } else {
      // 휴대폰에서는 창으로 열리므로 뒤로 가기로 닫히게 함
      openedDialog.current = true;
      window.history.pushState(null, "", url);
    }
  }, [isDesktop]);

  // 다른 아이템을 고르면 옆 창을 맨 위부터
  useFitHeight(aside, isDesktop);
  useEffect(() => {
    aside.current?.scrollTo({ top: 0 });
  }, [selected?.id]);

  // 뒤로 가기로 닫은 뒤에 남은 표시가 다음 창에 이어지지 않게
  useEffect(() => {
    if (!requestedItem) openedDialog.current = false;
  }, [requestedItem]);

  const closeDialog = () => {
    if (openedDialog.current) {
      openedDialog.current = false;
      window.history.back();
    } else {
      replaceQueryParams({ item: null }, { clearHash: true });
    }
  };

  const sortOptions = [
    ...(keyword ? [{ value: "relevance", label: t.relevance }] : []),
    ...priceSorts.map((sort) => ({ value: sort, label: t.sorts[sort] })),
  ];
  const sortValue: PriceSort | "relevance" = requestedSort ?? (keyword ? "relevance" : "slot");
  const hasMore = isRemote ? remote.hasNextPage : listed.length > items.length;

  const renderDetail = (item: PriceIndexItem, onClose?: () => void) => (
    <PriceDetail
      key={item.id}
      item={item}
      detail={detail}
      isLoading={!isRemote && detailQuery.isPending}
      isError={!isRemote && detailQuery.isError}
      onRetry={() => void detailQuery.refetch()}
      mode={mode}
      onModeChange={changeMode}
      locale={locale}
      isFavorite={favorites.has(item.id)}
      onToggleFavorite={() => toggleFavorite(item.id)}
      onClose={onClose}
    />
  );

  return (
    <main className={cn("mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6", locale !== "ja" && "break-keep")}>
      <header className={cn(card, "space-y-4 p-4 sm:p-5")}>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <h1 className="text-3xl font-black">{t.title}</h1>
          <div className="flex flex-wrap items-center gap-3">
            <fieldset className="inline-flex shrink-0 gap-0.5 rounded-lg border border-line bg-surface-elevated p-1">
              <legend className="sr-only">{t.mode}</legend>
              {(["pvp", "pve", "pvp-season"] as const).map((value) => (
                <label key={value} className="cursor-pointer">
                  <input type="radio" name="price-mode" className="peer sr-only" checked={value === mode} onChange={() => changeMode(value)} />
                  <span className="block rounded-md px-3.5 py-2 text-sm font-semibold hover:bg-surface peer-checked:bg-surface peer-checked:font-extrabold peer-checked:text-orange-700 peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-accent dark:peer-checked:text-orange-300">{t.modes[value]}</span>
                </label>
              ))}
            </fieldset>
            {mode === "pvp-season" && (
              <SeasonSelect locale={locale} seasons={season.data ?? []} value={season.seasonId} onChange={season.setSeasonId} isLoading={season.isLoading} isError={season.isError} onRetry={() => void season.refetch()} />
            )}
          </div>
        </div>
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            input.current?.blur();
            if (!isDesktop && query.trim() && items[0]) selectItem(items[0]);
          }}
        >
          <label className="flex h-13 items-center gap-3 rounded-xl border border-gray-300 bg-background px-4 focus-within:border-orange-500 focus-within:outline-2 focus-within:outline-accent dark:border-white/15">
            <Search size={20} aria-hidden="true" className="shrink-0 text-gray-500 dark:text-gray-400" />
            <input
              ref={input}
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              spellCheck={false}
              maxLength={80}
              aria-label={t.search}
              placeholder={t.search}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape" && query) {
                  event.preventDefault();
                  setQuery("");
                }
              }}
              className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-gray-500 dark:placeholder:text-gray-400"
            />
            {query ? (
              <button type="button" aria-label={t.clearSearch} onClick={() => { setQuery(""); input.current?.focus(); }} className="grid size-8 shrink-0 place-items-center rounded-md text-gray-600 hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-accent dark:text-gray-300">
                <X size={18} aria-hidden="true" />
              </button>
            ) : (
              <kbd aria-hidden="true" className="hidden rounded-md border border-line bg-surface px-2 py-0.5 font-sans text-sm font-semibold text-gray-600 lg:block dark:text-gray-300">/</kbd>
            )}
          </label>
        </form>
        {updatedAt && !isRemote && (
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {t.updated(new Intl.DateTimeFormat(intlLocale[locale], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(updatedAt)))}
          </p>
        )}
      </header>

      <HorizontalAdBanner className="my-7!" />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_408px]">
        <section aria-label={t.title} className={cn(card, "@container min-w-0")}>
          <div className="sticky top-[57px] z-20 rounded-t-xl border-b border-line bg-surface px-3 pt-1">
            {!isRemote && (
              <CategoryTabs
                label={t.categories}
                previousLabel={t.previousTabs}
                nextLabel={t.nextTabs}
                value={category ?? ""}
                onChange={(value) => filter({ category: value || null })}
                tabs={[
                  { value: "", label: t.all, count: index.data ? matched.length : null },
                  // 검색 결과에 없는 종류는 감춤 (고른 종류는 남김)
                  ...categoryGroups
                    .filter(({ value }) => !index.data || counts.has(value) || value === category)
                    .map(({ value, label }) => ({ value, label: label[locale], count: index.data ? counts.get(value) ?? 0 : null })),
                ]}
              />
            )}
            <div className={cn("flex items-center gap-2 py-2", !isRemote && "border-t border-line")}>
              {isRemote ? <p className="text-sm text-gray-600 dark:text-gray-300">{isPastSeason ? t.nameOrder : t.sorts.name}</p> : (
                <button
                  type="button"
                  aria-pressed={onlyFavorites}
                  onClick={() => filter({ favorites: onlyFavorites ? null : "1" })}
                  className={cn("inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-accent", onlyFavorites ? "border-orange-300 bg-orange-50 text-orange-800 dark:border-orange-400/40 dark:bg-orange-400/10 dark:text-orange-200" : "border-line hover:bg-surface-elevated")}
                >
                  <Star size={16} aria-hidden="true" className={onlyFavorites ? "fill-amber-400 text-amber-500" : undefined} />
                  {t.favorites}
                  {favorites.size > 0 && <span className="tabular-nums">{favorites.size}</span>}
                </button>
              )}
              <p aria-live="polite" className="ml-auto hidden text-sm whitespace-nowrap text-gray-600 tabular-nums sm:block dark:text-gray-300">{isLoading || isError ? "" : t.count(number.format(total))}</p>
              {!isRemote && (
                <SelectMenu
                  size="sm"
                  label={t.sort}
                  options={sortOptions}
                  value={sortValue}
                  onChange={(value) => filter({ sort: value === "relevance" || (value === "slot" && !keyword) ? null : value })}
                  className="ml-auto w-48 sm:ml-0"
                />
              )}
            </div>
          </div>

          {isError ? (
            <div role="alert" className="px-4 py-12 text-center">
              <p className="font-bold">{t.error}</p>
              <button type="button" onClick={() => void remote.refetch()} className="mt-3 rounded-lg border border-line px-4 py-2 text-sm font-bold hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-accent">{t.retry}</button>
            </div>
          ) : isLoading ? (
            <div role="status" aria-label={t.loading}>
              {Array.from({ length: 10 }, (_, row) => (
                <div key={row} className="flex items-center gap-3 border-b border-line px-3 py-2.5 last:border-b-0 motion-safe:animate-pulse">
                  <span className="h-12 w-14 shrink-0 rounded-lg bg-surface-elevated @2xl:w-18" />
                  <span className="flex-1 space-y-2"><span className="block h-4 w-2/5 rounded bg-surface-elevated" /><span className="block h-3 w-1/4 rounded bg-surface-elevated" /></span>
                  <span className="h-4 w-24 rounded bg-surface-elevated" />
                </div>
              ))}
            </div>
          ) : items.length ? (
            <>
              <PriceListHeader locale={locale} />
              <ListWithAds items={items} after={adPositions}>
                {(rows, part) => <ul className={part ? "border-t border-line" : undefined}>{rows.map((item) => (
                  <PriceRow
                    key={item.id}
                    item={item}
                    mode={mode}
                    locale={locale}
                    query={query}
                    isSelected={selected?.id === item.id}
                    isFavorite={favorites.has(item.id)}
                    onSelect={selectItem}
                    onToggleFavorite={toggleFavorite}
                  />
                ))}</ul>}
              </ListWithAds>
              {hasMore && (
                <div className="border-t border-line p-3">
                  <button
                    type="button"
                    disabled={isRemote && remote.isFetchingNextPage}
                    onClick={() => (isRemote ? void remote.fetchNextPage() : replaceQueryParams({ page: pricePageParam(page + 1) }))}
                    className="h-11 w-full rounded-lg border border-line text-sm font-bold hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-60"
                  >
                    {isRemote && remote.isFetchingNextPage ? t.loadingMore : t.more(number.format(Math.min(isRemote ? 20 : pageSize, total - items.length)))}
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="px-4 py-12 text-center">
              <p className="font-semibold">{onlyFavorites && !favorites.size ? t.emptyFavorites : t.empty}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {query.trim() && <ClearFilterButton locale={locale} value={query.trim()} onClear={() => setQuery("")} />}
                {category && <ClearFilterButton locale={locale} label={categoryGroups.find(({ value }) => value === category)?.label[locale]} onClear={() => filter({ category: null })} />}
                {onlyFavorites && <ClearFilterButton locale={locale} label={t.favorites} onClear={() => filter({ favorites: null })} />}
              </div>
            </div>
          )}
        </section>

        <aside ref={aside} id="price-detail" aria-label={t.detail} className="hidden scroll-mt-20 lg:sticky lg:top-[73px] lg:block lg:max-h-[calc(100dvh-89px)] lg:overflow-y-auto lg:overscroll-contain lg:rounded-xl lg:[scrollbar-color:var(--line)_transparent] lg:[scrollbar-width:thin]">
          <div className={cn(card, "p-5")}>
            {isDesktop && selected ? renderDetail(selected) : <p className="py-10 text-center text-sm text-gray-600 dark:text-gray-300">{isLoading ? t.loading : t.pickItem}</p>}
          </div>
        </aside>
      </div>

      {!isDesktop && requested && (
        <ModalDialog
          label={t.detail}
          onDismiss={closeDialog}
          dismissOnBackdrop
          className="mt-auto mb-0 max-h-[calc(100dvh-3rem)] w-full max-w-2xl rounded-b-none border-b-0 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          {renderDetail(requested, closeDialog)}
        </ModalDialog>
      )}
    </main>
  );
}
