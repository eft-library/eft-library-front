"use client";

import { Coins, Hammer, Package } from "lucide-react";
import Link from "next/link";

import { ItemGridImage } from "@/components/shared/item-grid-image";
import { SearchMatch } from "@/components/shared/search-match";
import { getPriceTraderName } from "@/features/price/traders";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils/class-name";
import { formatPrice } from "@/lib/utils/format-price";
import type { HideoutCopy } from "../copy";
import { bitcoinFarmSlug, type CraftEntry, type CraftProfit } from "../crafts";
import { formatDuration } from "../format";
import type { HideoutCatalog } from "../types";
import { doneText, focusRing, muted } from "../ui";
import { BitcoinCards } from "./bitcoin-cards";

const itemLink = `rounded wrap-anywhere underline-offset-2 hover:underline ${focusRing}`;

const columns = "@2xl:grid-cols-[minmax(0,4fr)_minmax(0,7fr)_172px]";

const headerCell = "flex min-w-0 items-center justify-center gap-1.5 py-2.5";
const headerIcon = "shrink-0 text-orange-700 dark:text-orange-300";
// 칸 사이(gap-x-5) 한가운데에 긋는 세로줄
const divider = "relative before:absolute before:inset-y-0 before:-left-2.5 before:w-px before:bg-gray-300 dark:before:bg-white/15";

/** 표 머리줄. 줄이 세로로 쌓이는 좁은 폭에서는 숨김 */
export function CraftListHeader({ hasPrices, className, t }: { hasPrices: boolean; className?: string; t: HideoutCopy }) {
  return (
    <div aria-hidden="true" className="@container">
      <div className={cn("hidden gap-x-5 border-line bg-surface-elevated px-3 text-sm font-bold @2xl:grid", columns, className)}>
        <span className={headerCell}><Hammer size={20} className={headerIcon} />{t.craftColumns.product}</span>
        <span className={cn(headerCell, divider)}><Package size={20} className={headerIcon} />{t.materials}</span>
        {hasPrices && <span className={cn(headerCell, divider)}><Coins size={20} className={headerIcon} />{t.craftColumns.profit}</span>}
      </div>
    </div>
  );
}

/** 제작 하나: 무엇이 되는지 · 들어가는 재료 · 남는 돈 */
export function CraftCard({ entry: { craft, station, level }, profit, items, query = "", showStation = false, hasPrices, bitcoinCards, onBitcoinCardsChange, locale, t }: {
  entry: CraftEntry;
  profit: CraftProfit;
  items: HideoutCatalog["items"];
  query?: string;
  showStation?: boolean;
  hasPrices: boolean;
  bitcoinCards: number;
  onBitcoinCardsChange?: (cards: number) => void;
  locale: Locale;
  t: HideoutCopy;
}) {
  const product = items[craft.itemId];
  const profitColor = profit.profit === null ? undefined : profit.profit > 0 ? doneText : profit.profit < 0 ? "text-red-700 dark:text-red-300" : undefined;
  const seller = profit.soldTo === "flea" ? t.soldOnFlea : t.soldTo(getPriceTraderName(profit.traderId, locale) ?? "");

  return (
    <article className="@container border-b border-line last:border-b-0">
      <div className={cn("grid gap-x-5 gap-y-3 p-3 @2xl:items-center", columns)}>
        <div className="flex min-w-0 items-center gap-3">
          <ItemGridImage item={product} className="h-18 w-22 @2xl:h-20 @2xl:w-24" />
          <div className="min-w-0">
            <h3 className="text-sm leading-snug font-bold">
              <Link href={`/item/info/${product.slug}`} className={itemLink}><SearchMatch text={product.name} query={query} /></Link>{" "}
              <span className="font-extrabold whitespace-nowrap tabular-nums">×{craft.count}</span>
            </h3>
            <p className={cn("mt-0.5 text-xs", muted)}>
              {[showStation ? `${station.name} ${t.level(level)}` : null, formatDuration(craft.seconds, t)].filter(Boolean).join(" · ")}
            </p>
            {craft.quests.map((quest) => (
              <p key={quest.slug} className="mt-0.5 text-xs">
                <Link href={`/quest/detail/${quest.slug}`} className={cn("rounded font-semibold text-orange-700 underline-offset-2 hover:underline dark:text-orange-300", focusRing)}>{t.questUnlock(quest.name)}</Link>
              </p>
            ))}
          </div>
        </div>

        {station.slug === bitcoinFarmSlug ? (
          <BitcoinCards cards={bitcoinCards} seconds={craft.seconds} hourly={hasPrices ? profit.hourly : null} onChange={onBitcoinCardsChange} locale={locale} t={t} />
        ) : <ul aria-label={t.materials} className="grid min-w-0 grid-cols-1 gap-x-3 gap-y-3 @min-[20rem]:grid-cols-2 @2xl:grid-cols-[repeat(auto-fill,minmax(164px,1fr))]">
          {craft.needs.map(({ itemId, count, tool }) => {
            const item = items[itemId];
            return (
              <li key={itemId} title={tool ? t.toolHint : undefined} className="flex min-w-0 items-center gap-2 text-xs leading-tight">
                <ItemGridImage item={item} className={cn("h-11 w-13 @2xl:h-12 @2xl:w-15", tool && "opacity-60")} />
                <span className="min-w-0">
                  <Link href={`/item/info/${item.slug}`} className={cn(itemLink, "font-semibold")}><SearchMatch text={item.name} query={query} /></Link>{" "}
                  {tool
                    ? <span className="inline-block rounded border border-line bg-surface-elevated px-1 font-bold whitespace-nowrap">{t.tool}</span>
                    : <span className="font-extrabold whitespace-nowrap tabular-nums">×{count}</span>}
                </span>
              </li>
            );
          })}
        </ul>}

        {hasPrices && (profit.profit === null ? (
          <div className={cn("text-xs", muted)}>
            <p>{t.noProfit}</p>
            {profit.revenue !== null && (
              <p className="mt-1 flex justify-between gap-2 tabular-nums"><span>{seller}</span><span className="font-bold whitespace-nowrap text-foreground">{formatPrice(profit.revenue, locale)}</span></p>
            )}
          </div>
        ) : (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-0.5 rounded-lg bg-surface-elevated px-3 py-2 text-xs tabular-nums @2xl:grid-cols-1 @2xl:bg-transparent @2xl:p-0">
            {[
              { label: t.craftHourly, value: profit.hourly, className: cn("text-base font-extrabold", profitColor) },
              { label: t.craftProfit, value: profit.profit, className: cn("font-bold", profitColor) },
              { label: t.craftCost, value: profit.cost, className: undefined },
              { label: seller, value: profit.revenue, className: undefined },
            ].map(({ label, value, className }) => (
              <div key={label} className="flex items-baseline justify-between gap-2">
                <dt className={cn("whitespace-nowrap", muted)}>{label}</dt>
                <dd className={cn("whitespace-nowrap", className)}>{formatPrice(value, locale)}</dd>
              </div>
            ))}
          </dl>
        ))}
      </div>
    </article>
  );
}
