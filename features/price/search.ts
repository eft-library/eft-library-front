import type { Locale } from "@/i18n/config";
import { getRankCategoryName } from "@/features/rank/categories";
import { isInitialConsonantQuery, normalizeSearchText, toInitialConsonants } from "@/lib/utils/search-text";
import type { PriceMode } from "@/types/api/price";
import type { PriceIndexItem } from "./data";
import { getBestPrice } from "./selling";

export const priceSorts = ["slot", "flea-desc", "flea-asc", "name"] as const;
export type PriceSort = (typeof priceSorts)[number];

export function getPriceSort(value: string | null) {
  return priceSorts.find((sort) => sort === value) ?? null;
}

export function getPriceItemName(item: Pick<PriceIndexItem, "name_en" | "name_ko" | "name_ja">, locale: Locale) {
  return (locale === "ko" ? item.name_ko : locale === "ja" ? item.name_ja : item.name_en) || item.name_en;
}

export function getSlotCount(item: Pick<PriceIndexItem, "width" | "height">) {
  return Math.max(1, item.width * item.height);
}

export function getSlotPrice(item: PriceIndexItem, mode: PriceMode) {
  const best = getBestPrice(item.prices[mode]);
  return best === null ? null : Math.round(best / getSlotCount(item));
}

export interface PriceSearchEntry {
  item: PriceIndexItem;
  names: string[];
  initials: string;
  category: string;
}

export function createPriceSearchEntries(items: PriceIndexItem[], locale: Locale): PriceSearchEntry[] {
  return items.map((item) => ({
    item,
    names: [getPriceItemName(item, locale), item.name_en, item.name_ko, item.name_ja].map((name) => normalizeSearchText(name ?? "")),
    initials: toInitialConsonants(normalizeSearchText(item.name_ko ?? "")),
    category: normalizeSearchText(getRankCategoryName(item.category ?? "", locale)),
  }));
}

/** 0 이름이 그대로 · 1 이름 앞부분 · 2 이름 중간 · 3 종류 이름 · null 안 맞음 */
export function getSearchRank(entry: PriceSearchEntry, keyword: string) {
  if (isInitialConsonantQuery(keyword)) {
    const at = entry.initials.indexOf(keyword);
    return at < 0 ? null : at === 0 ? 1 : 2;
  }
  let rank: number | null = null;
  for (const name of entry.names) {
    const at = name.indexOf(keyword);
    if (at < 0) continue;
    rank = Math.min(rank ?? 3, name.length === keyword.length ? 0 : at === 0 ? 1 : 2);
  }
  return rank ?? (entry.category.includes(keyword) ? 3 : null);
}

function comparePrice(left: number | null, right: number | null, direction: 1 | -1) {
  if (left === null || right === null) return left === right ? 0 : left === null ? 1 : -1;
  return (left - right) * direction;
}

export function comparePriceItems(left: PriceIndexItem, right: PriceIndexItem, sort: PriceSort, mode: PriceMode, locale: Locale) {
  const byName = getPriceItemName(left, locale).localeCompare(getPriceItemName(right, locale), locale);
  if (sort === "name") return byName;
  if (sort === "slot") return comparePrice(getSlotPrice(left, mode), getSlotPrice(right, mode), -1) || byName;
  return comparePrice(
    left.prices[mode]?.flea_market_price ?? null,
    right.prices[mode]?.flea_market_price ?? null,
    sort === "flea-asc" ? 1 : -1,
  ) || byName;
}
