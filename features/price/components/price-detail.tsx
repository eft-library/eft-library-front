"use client";

import { ArrowDown, ArrowUp, Check, ChevronRight, Star, X } from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";

import { ItemGridImage } from "@/components/shared/item-grid-image";
import { getRankCategoryName } from "@/features/rank/categories";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils/class-name";
import { formatPrice } from "@/lib/utils/format-price";
import { getLocalizedName } from "@/lib/utils/localized-text";
import type { PriceMode } from "@/types/api/price";
import { priceCopy } from "../copy";
import type { PriceDetailItem, PriceIndexItem } from "../data";
import { useFeeDiscount } from "../hooks/use-fee-discount";
import { getPriceItemName, getSlotCount } from "../search";
import { getSellOptions, intelligenceCenterDiscount } from "../selling";
import { getPriceTraderName, getTraderImage } from "../traders";
import type { PriceChartPoint } from "./price-chart";

const PriceChart = dynamic(() => import("./price-chart"), { ssr: false });

const hour = 3_600_000;
const periods = [
  { key: "day", hours: 24 },
  { key: "week", hours: 24 * 7 },
  { key: "all", hours: null },
] as const;
type Period = (typeof periods)[number]["key"];

const iconButton = "grid size-10 shrink-0 place-items-center rounded-lg text-gray-600 hover:bg-surface-elevated hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent dark:text-gray-300";

/** 지금 값과 몇 시간 전 값의 차이(%). 그 시각 앞뒤 기록이 없으면 null */
function getChange(points: PriceChartPoint[], hours: number) {
  const last = points.at(-1);
  if (!last) return null;
  const target = last.time - hours * hour;
  const past = points.findLast(({ time }) => time <= target + hour / 2);
  if (!past || past.time < target - 2 * hour || !past.price) return null;
  return ((last.price - past.price) / past.price) * 100;
}

function Change({ value, label, locale }: { value: number | null; label: string; locale: Locale }) {
  if (value === null) return null;
  const flat = Math.abs(value) < 0.05;
  const Icon = value > 0 ? ArrowUp : ArrowDown;
  return (
    <span className="inline-flex items-center gap-1 text-sm">
      <span className="text-gray-600 dark:text-gray-300">{label}</span>
      <span className={cn("inline-flex items-center font-bold tabular-nums", !flat && (value > 0 ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"))}>
        {flat ? priceCopy[locale].same : <><Icon size={14} strokeWidth={2.5} aria-label={value > 0 ? "+" : "-"} />{Math.abs(value).toFixed(1)}%</>}
      </span>
    </span>
  );
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-4">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-extrabold">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function PriceDetail({ item, detail, isLoading, isError, onRetry, mode, onModeChange, locale, isFavorite, onToggleFavorite, onClose }: {
  item: PriceIndexItem;
  detail: PriceDetailItem | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  mode: PriceMode;
  onModeChange: (mode: PriceMode) => void;
  locale: Locale;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onClose?: () => void;
}) {
  const t = priceCopy[locale];
  const name = getPriceItemName(item, locale);
  const summary = item.prices[mode];
  const [hasDiscount, setHasDiscount] = useFeeDiscount();
  const [period, setPeriod] = useState<Period>("week");
  const points = useMemo<PriceChartPoint[]>(
    () => (detail?.history_by_type[mode] ?? []).map(({ price, price_time }) => ({ price, time: Date.parse(price_time) })),
    [detail, mode],
  );
  const hours = periods.find(({ key }) => key === period)?.hours ?? null;
  const visible = useMemo(() => {
    const last = points.at(-1);
    return hours && last ? points.filter(({ time }) => time >= last.time - hours * hour) : points;
  }, [hours, points]);
  const traders = (detail?.trader_prices[mode] ?? [])
    .filter((row): row is typeof row & { price: number } => Boolean(row.price))
    .sort((left, right) => right.price - left.price);
  const otherTraders = traders.filter(({ trader_id }) => trader_id !== summary?.highest_trader_id);
  const traderName =
    getPriceTraderName(summary?.highest_trader_id, locale)
    ?? (traders[0] ? getLocalizedName(traders[0].trader, locale) : t.trader);
  const sell = summary ? getSellOptions(summary, hasDiscount ? intelligenceCenterDiscount : 0) : null;
  const headline = sell?.flea ?? sell?.trader ?? null;
  const slots = getSlotCount(item);
  const hasFleaPrice = Object.values(item.prices).some((row) => row?.flea_market_price);
  const difference = sell?.fleaNet && sell.trader ? Math.abs(sell.fleaNet - sell.trader) : 0;

  const option = (kind: "flea" | "trader", icon: ReactNode, label: string, value: number, note?: string) => {
    const best = sell?.winner === kind;
    return (
      <li className={cn("rounded-lg border px-3 py-2.5", best ? "border-orange-300 bg-orange-50 dark:border-orange-400/40 dark:bg-orange-400/10" : "border-line")}>
        <span className="flex items-center gap-2.5">
          {icon}
          <span className="flex min-w-0 flex-1 items-center gap-1.5 font-bold">
            {label}
            {best && <Check size={16} strokeWidth={3} aria-label={t.best} className="shrink-0 text-orange-700 dark:text-orange-300" />}
          </span>
          <span className={cn("shrink-0 tabular-nums", best ? "text-lg font-extrabold" : "font-bold")}>{formatPrice(value, locale)}</span>
        </span>
        {note && <span className="mt-0.5 block text-right text-xs text-gray-600 dark:text-gray-300">{note}</span>}
      </li>
    );
  };

  return (
    // 휴대폰에서는 창으로 열려서 페이지 바깥에 그려지므로 줄바꿈 규칙을 여기에도 둠
    <div className={cn("space-y-4", locale !== "ja" && "break-keep")}>
      <header className="flex items-start gap-3">
        <ItemGridImage item={item} className="h-24" width={Math.min(112, item.width * 64, (96 * item.width) / item.height)} />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg leading-snug font-extrabold wrap-anywhere">{name}</h2>
          {!name.toLowerCase().includes(item.name_en.toLowerCase()) && <p className="text-xs text-gray-600 dark:text-gray-300">{item.name_en}</p>}
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
            {[item.category ? getRankCategoryName(item.category, locale) : null, item.category === "Ammo" ? null : t.cells(slots)].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="-mt-1.5 -mr-1.5 flex">
          <button type="button" aria-pressed={isFavorite} aria-label={isFavorite ? t.removeFavorite(name) : t.addFavorite(name)} onClick={onToggleFavorite} className={iconButton}>
            <Star size={20} aria-hidden="true" className={isFavorite ? "fill-amber-400 text-amber-500" : undefined} />
          </button>
          {onClose && <button type="button" aria-label={t.close} onClick={onClose} className={iconButton}><X size={20} aria-hidden="true" /></button>}
        </div>
      </header>

      <div>
        <p className="text-sm font-semibold text-gray-600 dark:text-gray-300">{sell?.flea ? t.flea : sell?.trader ? `${t.trader} · ${traderName}` : t.flea}</p>
        <p className="text-3xl font-black tracking-tight">{headline === null ? t.noPrice : formatPrice(headline, locale)}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
          {headline !== null && slots > 1 && <span className="text-sm"><span className="text-gray-600 dark:text-gray-300">{t.slot} </span><b className="tabular-nums">{formatPrice(Math.round(headline / slots), locale)}</b></span>}
          {sell?.flea ? <><Change value={getChange(points, 24)} label={t.change.day} locale={locale} /><Change value={getChange(points, 24 * 7)} label={t.change.week} locale={locale} /></> : null}
        </div>
        <Link href={`/item/info/${item.normalized_name}`} className="mt-2 inline-flex items-center gap-0.5 rounded text-sm font-bold text-orange-700 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-accent dark:text-orange-300">
          {t.itemInfo}<ChevronRight size={16} aria-hidden="true" />
        </Link>
      </div>

      {sell?.winner && (
        <Section title={t.sellTitle}>
          <ul className="space-y-2">
            {sell.fleaNet !== null && option("flea",
              <Image src="https://image.eftlibrary.com/eftlibrary/tkl_main/fleamarket.webp" alt="" width={36} height={36} className="size-9 shrink-0 rounded-md object-cover" />,
              t.sellFlea, sell.fleaNet, sell.fee === null ? t.feeUnknown : t.fee(formatPrice(sell.fee, locale)))}
            {sell.trader && summary?.highest_trader_id ? option("trader",
              <Image src={getTraderImage(summary.highest_trader_id)} alt="" width={36} height={36} className="size-9 shrink-0 rounded-md object-cover" />,
              traderName, sell.trader) : null}
          </ul>
          {!sell.trader && <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">{t.noTraders}</p>}
          {isLoading && (summary?.trader_count ?? 0) > 1 ? (
            <div aria-hidden="true" className="mt-2 rounded-lg bg-surface-elevated motion-safe:animate-pulse" style={{ height: 14 + ((summary?.trader_count ?? 0) - 1) * 32 }} />
          ) : otherTraders.length > 0 && (
            <ul aria-label={t.traders} className="mt-2 space-y-1 rounded-lg border border-line px-3 py-2">
              {otherTraders.map((row) => {
                const label = getPriceTraderName(row.trader_id, locale) ?? getLocalizedName(row.trader, locale);
                return (
                  <li key={row.id} className="flex h-7 min-w-0 items-center gap-2 text-sm">
                    <Image src={row.trader.image} alt="" width={24} height={24} className="size-6 shrink-0 rounded object-cover" />
                    <span title={label} className="min-w-0 flex-1 truncate">{label}</span>
                    <span className="shrink-0 font-bold tabular-nums">{formatPrice(row.price, locale)}</span>
                  </li>
                );
              })}
            </ul>
          )}
          {sell.fleaNet === null
            ? <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">{t.onlyTrader}</p>
            : <>
              {difference > 0 && <p className="mt-2 text-sm font-semibold">{t.better(sell.winner === "flea" ? t.sellFlea : traderName, formatPrice(difference, locale))}</p>}
              <label className="mt-2 flex cursor-pointer items-start gap-2 rounded text-sm focus-within:outline-2 focus-within:outline-accent">
                <input type="checkbox" checked={hasDiscount} onChange={(event) => setHasDiscount(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-orange-600 outline-none dark:accent-orange-400" />
                <span>{t.discount} <span className="text-gray-600 dark:text-gray-300">({t.discountHint})</span></span>
              </label>
            </>}
        </Section>
      )}

      <Section
        title={t.history}
        aside={points.length > 1 && (
          <div role="group" aria-label={t.history} className="flex gap-0.5 rounded-lg bg-surface-elevated p-1">
            {periods.map(({ key }) => (
              <button key={key} type="button" aria-pressed={period === key} onClick={() => setPeriod(key)} className={cn("rounded px-2 py-1 text-xs focus-visible:outline-2 focus-visible:outline-accent", period === key ? "bg-surface font-bold text-orange-700 shadow-sm dark:text-orange-300" : "font-medium hover:bg-surface")}>
                {t.periods[key]}
              </button>
            ))}
          </div>
        )}
      >
        {isError ? (
          <p role="alert" className="text-sm">{t.error} <button type="button" onClick={onRetry} className="font-bold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-accent">{t.retry}</button></p>
        ) : isLoading ? (
          <div aria-label={t.loading} className="h-[272px] rounded-lg bg-surface-elevated motion-safe:animate-pulse" />
        ) : visible.length > 1 ? (
          <>
            <div className="h-48 text-gray-600 dark:text-gray-300"><PriceChart points={visible} hourly={period === "day"} locale={locale} /></div>
            <dl className="mt-3 grid grid-cols-3 gap-2">
              {([
                [t.low, Math.min(...visible.map(({ price }) => price))],
                [t.average, Math.round(visible.reduce((sum, { price }) => sum + price, 0) / visible.length)],
                [t.high, Math.max(...visible.map(({ price }) => price))],
              ] as const).map(([label, value]) => (
                <div key={label} className="min-w-0 rounded-lg bg-surface-elevated px-3 py-2">
                  <dt className="text-xs text-gray-600 dark:text-gray-300">{label}</dt>
                  <dd className="text-sm font-bold break-words tabular-nums">{formatPrice(value, locale)}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : <p className="text-sm text-gray-600 dark:text-gray-300">{t.noHistory}</p>}
      </Section>

      {/* 지난 시즌처럼 비교할 플리 시세가 하나도 없으면 뺌 */}
      {hasFleaPrice && (
        <Section title={t.compare}>
          <div className="grid grid-cols-3 gap-2">
            {(["pvp", "pve", "pvp-season"] as const).map((value) => {
              const price = item.prices[value]?.flea_market_price ?? null;
              return (
                <button key={value} type="button" aria-pressed={value === mode} onClick={() => onModeChange(value)} className={cn("min-w-0 rounded-lg border px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-accent", value === mode ? "border-orange-300 bg-orange-50 dark:border-orange-400/40 dark:bg-orange-400/10" : "border-line hover:bg-surface-elevated")}>
                  <span className="block text-xs text-gray-600 dark:text-gray-300">{t.modes[value]}</span>
                  <span className="block text-sm font-bold break-words tabular-nums">{price === null ? t.noPrice : formatPrice(price, locale)}</span>
                </button>
              );
            })}
          </div>
        </Section>
      )}
    </div>
  );
}
