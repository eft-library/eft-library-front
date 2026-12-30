"use client";

import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils/class-name";
import { formatPrice } from "@/lib/utils/format-price";
import type { HideoutCopy } from "../copy";
import { intlLocale } from "../format";
import { maxBitcoinCards } from "../progress";
import { focusRing, muted } from "../ui";
import { CountStepper } from "./count-stepper";

/** 레벨마다 꽂을 수 있는 최대 장수 */
const slotCounts = [10, 25, maxBitcoinCards];

/** 비트코인 채굴: 꽂은 그래픽 카드 수를 넣으면 시간과 이익을 다시 계산 */
export function BitcoinCards({ cards, seconds, hourly, onChange, locale, t }: {
  cards: number;
  /** 비트코인 하나에 걸리는 시간 */
  seconds: number;
  hourly: number | null;
  onChange?: (cards: number) => void;
  locale: Locale;
  t: HideoutCopy;
}) {
  const perDay = new Intl.NumberFormat(intlLocale[locale], { maximumFractionDigits: 2 }).format(86_400 / seconds);
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <span className="text-xs font-bold">{t.graphicsCards}</span>
        <CountStepper name={t.graphicsCards} value={cards} total={maxBitcoinCards} min={1} max={maxBitcoinCards} disabled={!onChange} onChange={(count) => onChange?.(count)} t={t} />
        <span role="group" aria-label={t.graphicsCards} className="flex gap-1">
          {slotCounts.map((count) => (
            <button key={count} type="button" aria-pressed={cards === count} disabled={!onChange} onClick={() => onChange?.(count)} className={cn("h-9 rounded-lg border px-2.5 text-xs font-semibold tabular-nums", focusRing, cards === count ? "border-orange-300 bg-orange-50 text-orange-800 dark:border-orange-400/40 dark:bg-orange-400/10 dark:text-orange-200" : "border-line hover:bg-surface-elevated")}>{t.cardCount(count)}</button>
          ))}
        </span>
      </div>
      <p aria-live="polite" className={cn("text-xs tabular-nums", muted)}>
        {t.bitcoinPerDay(perDay)}{hourly !== null && ` · ${formatPrice(hourly * 24, locale)}`}
      </p>
    </div>
  );
}
