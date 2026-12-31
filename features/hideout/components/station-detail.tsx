"use client";

import { Check, Circle, Clock3, Hammer, RotateCcw } from "lucide-react";
import Image from "next/image";
import { useMemo, useState, type ReactNode } from "react";

import { ItemGridImage } from "@/components/shared/item-grid-image";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils/class-name";
import { formatPrice } from "@/lib/utils/format-price";
import type { HideoutCopy } from "../copy";
import { bitcoinFarmSlug, getCraftProfit, withBitcoinCards } from "../crafts";
import { formatDuration, getLevelEffects, intlLocale } from "../format";
import { bitcoinCardsId, getBitcoinCards, getBuiltLevel, getBuyPrice, getCurrencySign, getMaterialCost, getOwnedCount, getUnmetStations, type HideoutProgress } from "../progress";
import type { HideoutCatalog, HideoutPriceMode, HideoutStation } from "../types";
import { card, doneText, focusRing, muted, plainButton, primaryButton } from "../ui";
import { CraftCard, CraftListHeader } from "./craft-card";
import { MaterialRow } from "./material-row";
import { StationIcon } from "./station-icon";

const visibleCrafts = 6;

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-2.5 flex min-h-9 flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-extrabold">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function StationDetail({ station, level: selectedLevel, catalog, progress, priceMode, feeDiscount, disabled, onLevelChange, onStationChange, onBuild, onCancel, onOwnedChange, onCollectAll, onShowCrafts, locale, t }: {
  station: HideoutStation;
  level: number;
  catalog: HideoutCatalog;
  progress: HideoutProgress;
  priceMode: HideoutPriceMode;
  feeDiscount: number;
  disabled: boolean;
  onLevelChange: (level: number) => void;
  onStationChange: (slug: string, level?: number) => void;
  onBuild: (level: number) => void;
  onCancel: (level: number) => void;
  onOwnedChange: (itemId: string, foundInRaid: boolean, count: number) => void;
  onCollectAll: (level: number) => void;
  onShowCrafts: () => void;
  locale: Locale;
  t: HideoutCopy;
}) {
  const { stations, items } = catalog;
  const level = station.levels.find((entry) => entry.level === selectedLevel) ?? station.levels[0];
  const builtLevel = getBuiltLevel(station, progress.built);
  const isBuilt = level.level <= builtLevel;
  const isNext = level.level === builtLevel + 1;
  const [showAllCrafts, setShowAllCrafts] = useState(false);
  const number = new Intl.NumberFormat(intlLocale[locale]);

  const materials = level.materials.filter(({ itemId }) => !getCurrencySign(itemId));
  const money = level.materials.filter(({ itemId }) => getCurrencySign(itemId));
  const isCollected = materials.every(({ itemId, count, foundInRaid }) => getOwnedCount(progress, itemId, foundInRaid) >= count);
  const unmet = getUnmetStations(level, stations, progress.built);
  const { cost, unknown } = getMaterialCost(level.materials, catalog, progress, priceMode);
  const effects = getLevelEffects(station, level.level, t);
  const dependents = stations.flatMap((other) =>
    other.levels.filter((entry) => entry.stations.some((need) => need.slug === station.slug && need.level === level.level)).map((entry) => ({ other, level: entry.level })),
  );
  const bitcoinCards = getBitcoinCards(progress);
  const crafts = useMemo(
    // 비트코인은 1레벨 제작이지만 레벨이 오르면 카드 칸이 늘어나므로 모든 레벨에서 보여 줌
    () => station.levels
      .filter((entry) => entry === level || station.slug === bitcoinFarmSlug)
      .flatMap((entry) => entry.crafts.map((craft) => withBitcoinCards({ craft, station, level: entry.level }, bitcoinCards)))
      .map((entry) => ({ entry, profit: getCraftProfit(entry.craft, items, priceMode, feeDiscount) }))
      .sort((left, right) => (right.profit.hourly ?? -Infinity) - (left.profit.hourly ?? -Infinity)),
    [bitcoinCards, feeDiscount, items, level, priceMode, station],
  );
  const hasPrices = Object.values(items).some(({ prices }) => prices !== null);
  const status = isBuilt ? "built" : !isNext ? "later" : unmet.length ? "blocked" : isCollected ? "buildable" : "ready";
  const hasConditions = level.stations.length + level.traders.length + level.skills.length > 0;

  return (
    <article id="hideout-level" aria-label={station.name} className={cn(card, "min-w-0 scroll-mt-20")}>
      <header className="flex flex-col gap-4 border-b border-line p-4 sm:p-5 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3.5">
          <StationIcon id={station.id} size={72} className={builtLevel ? "text-orange-600 dark:text-orange-300" : "text-gray-400 dark:text-gray-500"} />
          <div className="min-w-0 flex-1">
            <h2 className="text-2xl leading-tight font-black">{station.name}</h2>
            {t.about[station.slug] && <p className={cn("mt-1 text-sm", muted)}>{t.about[station.slug]}</p>}
          </div>
        </div>
        <div role="group" aria-label={t.levels} className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
          {station.levels.map((entry) => {
            const isSelected = entry.level === level.level;
            const done = entry.level <= builtLevel;
            return (
              <button
                key={entry.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onLevelChange(entry.level)}
                className={cn(
                  "inline-flex h-10 min-w-20 flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 text-sm font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:flex-none sm:px-5",
                  isSelected ? "border-orange-400 bg-orange-50 text-orange-800 dark:border-orange-400/60 dark:bg-orange-400/10 dark:text-orange-200" : "border-line hover:bg-surface-elevated",
                )}
              >
                {done && <Check size={18} strokeWidth={3} aria-label={t.status.built} className={doneText} />}
                {t.level(entry.level)}
              </button>
            );
          })}
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line bg-surface-elevated/50 px-4 py-3 sm:px-5">
        <div className="mr-auto">
          <p className={cn("text-sm font-extrabold", (status === "built" || status === "buildable") && doneText, status === "ready" && "text-orange-700 dark:text-orange-300")}>{status === "later" ? t.earlierFirst(builtLevel + 1) : t.status[status]}</p>
          <p className={cn("flex items-center gap-1.5 text-sm", muted)}><Clock3 size={16} aria-hidden="true" />{level.seconds ? `${t.time} ${formatDuration(level.seconds, t)}` : t.instant}</p>
        </div>
        {isBuilt ? (
          <button type="button" disabled={disabled} onClick={() => onCancel(level.level)} className={plainButton}><RotateCcw size={16} aria-hidden="true" />{t.cancel(level.level)}</button>
        ) : (
          <button type="button" disabled={disabled} onClick={() => onBuild(level.level)} className={primaryButton}><Hammer size={20} aria-hidden="true" />{t.build(level.level)}</button>
        )}
      </div>

      <div className="space-y-6 p-4 sm:p-5">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <Section
            title={t.materials}
            aside={materials.length > 0 && !isBuilt && (isCollected
              ? <span className={cn("inline-flex items-center gap-1 text-sm font-bold", doneText)}><Check size={18} strokeWidth={3} aria-hidden="true" />{t.allCollected}</span>
              : <button type="button" disabled={disabled} onClick={() => onCollectAll(level.level)} className={cn(plainButton, "h-9 px-3")}>{t.collectAll}</button>)}
          >
            {materials.length ? (
              <ul className="grid gap-1.5 xl:grid-cols-2">
                {materials.map(({ id, itemId, count, foundInRaid }) => {
                  const item = items[itemId];
                  const owned = getOwnedCount(progress, itemId, foundInRaid);
                  const price = getBuyPrice(item, priceMode, foundInRaid);
                  if (isBuilt) {
                    return (
                      <li key={id} id={`material-${id}`} className="flex scroll-mt-20 items-center gap-3 rounded-lg border border-line px-2.5 py-2 text-sm target:ring-2 target:ring-orange-500">
                        <ItemGridImage item={item} className="h-14 w-16" />
                        <span className="min-w-0 flex-1 font-semibold">{item.name}</span>
                        <span className="font-bold tabular-nums">×{number.format(count)}</span>
                      </li>
                    );
                  }
                  return (
                    <MaterialRow
                      key={id}
                      id={`material-${id}`}
                      item={item}
                      total={count}
                      owned={owned}
                      badge={foundInRaid && <span className="inline-block rounded border border-orange-300 bg-orange-50 px-1.5 text-xs font-bold text-orange-800 dark:border-orange-400/40 dark:bg-orange-400/10 dark:text-orange-200">{t.foundInRaid}</span>}
                      note={foundInRaid ? t.foundInRaidHint : price === null ? null : t.each(formatPrice(price, locale))}
                      disabled={disabled}
                      onChange={(next) => onOwnedChange(itemId, foundInRaid, next)}
                      t={t}
                    />
                  );
                })}
              </ul>
            ) : !money.length && <p className={cn("text-sm", muted)}>{t.noMaterials}</p>}
            {(money.length > 0 || (!isBuilt && cost > 0)) && (
              <dl className={cn("space-y-1 rounded-lg bg-surface-elevated px-3.5 py-2.5 text-sm", materials.length > 0 && "mt-3")}>
                {money.length > 0 && <div className="flex flex-wrap justify-between gap-x-4"><dt>{t.money}</dt><dd className="font-extrabold tabular-nums">{money.map(({ itemId, count }) => `${number.format(count)} ${getCurrencySign(itemId)}`).join(" + ")}</dd></div>}
                {!isBuilt && cost > 0 && (
                  <div className="flex flex-wrap justify-between gap-x-4">
                    <dt>{t.missingCost}{unknown > 0 && <span className={cn("ml-1.5 text-xs", muted)}>({t.unknownCost(unknown)})</span>}</dt>
                    <dd className="font-extrabold tabular-nums">{formatPrice(cost, locale)}</dd>
                  </div>
                )}
              </dl>
            )}
          </Section>

          <div className="space-y-6">
            <Section title={t.conditions}>
              {hasConditions ? (
                <ul className="space-y-1.5 text-sm">
                  {level.stations.map((need) => {
                    const other = stations.find(({ slug }) => slug === need.slug);
                    if (!other) return null;
                    const isMet = !unmet.includes(need);
                    return (
                      <li key={need.slug}>
                        <button type="button" onClick={() => onStationChange(need.slug, need.level)} className={cn("flex w-full items-center gap-2.5 rounded-lg border border-line px-2.5 py-2 text-left hover:bg-surface-elevated", focusRing)}>
                          <StationIcon id={other.id} size={40} className={isMet ? "text-orange-600 dark:text-orange-300" : "text-gray-400 dark:text-gray-500"} />
                          <span className="min-w-0 flex-1 font-semibold">{other.name} {t.level(need.level)}</span>
                          {isMet
                            ? <span className={cn("inline-flex items-center gap-1 text-xs font-bold", doneText)}><Check size={18} strokeWidth={3} aria-hidden="true" />{t.met}</span>
                            : <span className="inline-flex items-center gap-1 text-xs font-bold"><Circle size={14} aria-hidden="true" />{t.unmet}</span>}
                        </button>
                      </li>
                    );
                  })}
                  {level.traders.map((trader) => (
                    <li key={trader.id} className="flex items-center gap-2.5 rounded-lg border border-line px-2.5 py-2">
                      {trader.image && <Image src={trader.image} alt="" width={40} height={40} className="size-10 shrink-0 rounded object-cover" />}
                      <span className="min-w-0 flex-1 font-semibold">{t.traderLevel(trader.name, trader.level)}</span>
                      <span className={cn("text-xs", muted)}>{t.checkInGame}</span>
                    </li>
                  ))}
                  {level.skills.map((skill) => (
                    <li key={skill.name} className="flex items-center gap-2.5 rounded-lg border border-line px-2.5 py-2">
                      <span className="min-w-0 flex-1 font-semibold">{t.skillLevel(skill.name, skill.level)}</span>
                      <span className={cn("text-xs", muted)}>{t.checkInGame}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className={cn("text-sm", muted)}>{t.noConditions}</p>}
            </Section>

            {effects.length > 0 && (
              <Section title={t.effects}>
                <dl className="divide-y divide-line rounded-lg border border-line px-3 text-sm">
                  {effects.map(({ label, value, total }) => (
                    <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2">
                      <dt>{label}</dt>
                      <dd className="ml-auto text-right font-extrabold tabular-nums">{value}{total && <span className={cn("block text-xs font-medium", muted)}>{t.total(total)}</span>}</dd>
                    </div>
                  ))}
                </dl>
              </Section>
            )}

            {dependents.length > 0 && (
              <Section title={t.unlocks}>
                <ul className="flex flex-wrap gap-1.5">
                  {dependents.map(({ other, level: otherLevel }) => (
                    <li key={`${other.id}-${otherLevel}`}>
                      <button type="button" onClick={() => onStationChange(other.slug, otherLevel)} className={cn("rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold hover:bg-surface-elevated", focusRing)}>{other.name} {t.level(otherLevel)}</button>
                    </li>
                  ))}
                </ul>
              </Section>
            )}
          </div>
        </div>

        {crafts.length > 0 && (
          <Section title={`${t.crafts} ${crafts.length}`} aside={<button type="button" onClick={onShowCrafts} className={cn("rounded text-sm font-bold text-orange-700 underline-offset-2 hover:underline dark:text-orange-300", focusRing)}>{t.allCrafts}</button>}>
            <div className="overflow-hidden rounded-lg border border-line">
              {station.slug !== bitcoinFarmSlug && <CraftListHeader hasPrices={hasPrices} className="border-b" t={t} />}
              {(showAllCrafts ? crafts : crafts.slice(0, visibleCrafts)).map(({ entry, profit }) => (
                <CraftCard key={entry.craft.id} entry={entry} profit={profit} items={items} hasPrices={hasPrices} bitcoinCards={bitcoinCards} onBitcoinCardsChange={disabled ? undefined : (count) => onOwnedChange(bitcoinCardsId, false, count)} locale={locale} t={t} />
              ))}
            </div>
            {!showAllCrafts && crafts.length > visibleCrafts && (
              <button type="button" onClick={() => setShowAllCrafts(true)} className={cn(plainButton, "mt-2 h-11 w-full")}>{t.moreCrafts(number.format(crafts.length - visibleCrafts))}</button>
            )}
          </Section>
        )}
      </div>
    </article>
  );
}
