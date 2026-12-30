"use client";

import { Star } from "lucide-react";
import Image from "next/image";
import { memo } from "react";

import { ItemGridImage } from "@/components/shared/item-grid-image";
import { SearchMatch } from "@/components/shared/search-match";
import { getRankCategoryName } from "@/features/rank/categories";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils/class-name";
import { formatPrice } from "@/lib/utils/format-price";
import type { PriceMode } from "@/types/api/price";
import { priceCopy } from "../copy";
import type { PriceIndexItem } from "../data";
import { getPriceItemName, getSlotCount, getSlotPrice } from "../search";
import { getPriceTraderName, getTraderImage } from "../traders";
import { Sparkline } from "./sparkline";

// 목록 폭(@container)이 넓으면 표처럼 칸을 나누고, 좁으면 값 두 줄로 모음
const columns = "@2xl:grid-cols-[72px_minmax(0,1fr)_112px_104px_132px_66px]";

export function PriceListHeader({ locale }: { locale: Locale }) {
  const t = priceCopy[locale];
  return (
    <div aria-hidden="true" className={cn("hidden border-b border-line py-2 pr-14 pl-3 text-xs font-bold text-gray-600 @2xl:grid @2xl:gap-3 dark:text-gray-300", columns)}>
      <span className="col-span-2">{t.item}</span>
      <span className="text-right">{t.flea}</span>
      <span className="text-right">{t.slot}</span>
      <span className="text-right">{t.trader}</span>
      <span className="text-right">{t.trend}</span>
    </div>
  );
}

export const PriceRow = memo(function PriceRow({ item, mode, locale, query, isSelected, isFavorite, onSelect, onToggleFavorite }: {
  item: PriceIndexItem;
  mode: PriceMode;
  locale: Locale;
  query: string;
  isSelected: boolean;
  isFavorite: boolean;
  onSelect: (item: PriceIndexItem) => void;
  onToggleFavorite: (id: string) => void;
}) {
  const t = priceCopy[locale];
  const name = getPriceItemName(item, locale);
  const summary = item.prices[mode];
  const flea = summary?.flea_market_price ?? null;
  const trader = summary?.highest_trader_price ?? null;
  const traderId = summary?.highest_trader_id;
  const isRound = item.category === "Ammo";
  const slots = getSlotCount(item);
  const slotPrice = isRound ? null : getSlotPrice(item, mode);
  const muted = "text-gray-600 dark:text-gray-300";

  return (
    <li className={cn("flex items-center border-b border-line pr-2 last:border-b-0", isSelected ? "bg-orange-50 shadow-[inset_3px_0_0_var(--accent)] dark:bg-orange-400/10" : "hover:bg-surface-elevated/60")}>
      <button
        type="button"
        aria-current={isSelected || undefined}
        onClick={() => onSelect(item)}
        className={cn("grid min-h-19 min-w-0 flex-1 grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-3 py-1.5 pl-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent", columns)}
      >
        <ItemGridImage item={item} className="h-12 w-full" />
        <span className="min-w-0">
          <span className="line-clamp-2 text-sm leading-snug font-bold wrap-anywhere"><SearchMatch text={name} query={query} /></span>
          <span className={cn("mt-0.5 block truncate text-xs", muted)}>
            {[item.category ? getRankCategoryName(item.category, locale) : null, slots > 1 ? t.cells(slots) : null].filter(Boolean).join(" · ")}
          </span>
        </span>

        {/* 좁은 목록: 값 두 줄 */}
        <span className="text-right @2xl:hidden">
          <span className="block text-sm font-extrabold whitespace-nowrap tabular-nums">{flea ?? trader ? formatPrice(flea ?? trader, locale) : t.noPrice}</span>
          <span className={cn("block text-xs whitespace-nowrap tabular-nums", muted)}>
            {flea === null
              ? trader === null ? null : getPriceTraderName(traderId, locale) ?? t.trader
              : slots > 1 && slotPrice ? `${t.slot} ${formatPrice(slotPrice, locale)}` : null}
          </span>
        </span>

        {/* 넓은 목록: 칸마다 하나씩 */}
        <span className={cn("hidden text-right text-sm tabular-nums @2xl:block", flea === null ? cn("text-xs", muted) : "font-extrabold")}>{flea === null ? t.noFlea : formatPrice(flea, locale)}</span>
        <span className="hidden text-right text-sm tabular-nums @2xl:block">{slotPrice === null ? "–" : formatPrice(slotPrice, locale)}</span>
        <span className="hidden items-center justify-end gap-1.5 text-sm tabular-nums @2xl:flex">
          {trader === null ? "–" : formatPrice(trader, locale)}
          {trader !== null && traderId ? <Image src={getTraderImage(traderId)} alt={getPriceTraderName(traderId, locale) ?? ""} title={getPriceTraderName(traderId, locale) ?? undefined} width={22} height={22} className="size-[22px] rounded object-cover" /> : null}
        </span>
        <span className="hidden @2xl:block"><Sparkline values={item.trend_by_type[mode] ?? []} /></span>
      </button>
      <button
        type="button"
        aria-pressed={isFavorite}
        aria-label={isFavorite ? t.removeFavorite(name) : t.addFavorite(name)}
        onClick={() => onToggleFavorite(item.id)}
        className="grid size-10 shrink-0 place-items-center rounded-lg text-gray-500 hover:bg-surface-elevated hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent dark:text-gray-400"
      >
        <Star size={18} aria-hidden="true" className={isFavorite ? "fill-amber-400 text-amber-500" : undefined} />
      </button>
    </li>
  );
});
