"use client";

import { ClipboardList, Hammer, PencilLine, RotateCcw, ShoppingCart, Undo2, X } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { HorizontalAdBanner } from "@/components/shared/ad-banner";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useFeeDiscount } from "@/features/price/hooks/use-fee-discount";
import { intelligenceCenterDiscount } from "@/features/price/selling";
import { getPriceMode, priceViewStorageKey } from "@/features/price/url-filters";
import { useListSearchQuery } from "@/hooks/use-list-search-query";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils/class-name";
import { formatPrice } from "@/lib/utils/format-price";
import { replaceQueryParams } from "@/lib/utils/replace-query-params";
import { hideoutCopy } from "../copy";
import { intlLocale } from "../format";
import { useHideoutProgress } from "../hooks/use-hideout-progress";
import {
  emptyProgress, getBuiltLevel, getBuyPrice, getCurrencySign, getNextLevel, getOwnedCount, getShoppingList, getBuildStatus, setOwnedCount, setStationLevel,
  spendMaterials, withStartingLevels, type HideoutProgress,
} from "../progress";
import type { HideoutCatalog, HideoutPriceMode } from "../types";
import { card, focusRing, muted, plainButton, primaryButton, segment, segmentGroup } from "../ui";
import { CraftList, craftSorts } from "./craft-list";
import { ItemList, itemScopes, itemSorts } from "./item-list";
import { LevelEditor } from "./level-editor";
import { StationDetail } from "./station-detail";
import { StationList, type StationFilter } from "./station-list";

const tabs = [
  { key: "station", param: null },
  { key: "items", param: "all-items" },
  { key: "crafts", param: "crafts" },
] as const;
type Tab = (typeof tabs)[number]["key"];

function pick<T extends string>(values: readonly T[], value: string | null) {
  return values.find((entry) => entry === value) ?? values[0];
}

/** 게임 모드. 은신처 기록과 시세가 같이 바뀌고, 시세 화면에서 마지막으로 본 모드를 이어받음 */
function usePriceMode() {
  const [mode, setMode] = useState<HideoutPriceMode>("pvp");
  useEffect(() => {
    try {
      setMode(getPriceMode(new URLSearchParams(localStorage.getItem(priceViewStorageKey) ?? "").get("mode")));
    } catch {
      // 저장소를 못 쓰면 PVP 기준
    }
  }, []);
  const update = (next: HideoutPriceMode) => {
    setMode(next);
    try {
      localStorage.setItem(priceViewStorageKey, new URLSearchParams({ mode: next }).toString());
    } catch {
      // 이번 화면에서만 적용
    }
  };
  return [mode, update] as const;
}

export function HideoutPage({ catalog, initialStation, locale }: { catalog: HideoutCatalog; initialStation: string; locale: Locale }) {
  const t = hideoutCopy[locale];
  const { stations } = catalog;
  const number = useMemo(() => new Intl.NumberFormat(intlLocale[locale]), [locale]);
  const params = useSearchParams();
  const slug = usePathname().split("/")[2];
  const station = stations.find((entry) => entry.slug === slug) ?? stations.find((entry) => entry.slug === initialStation) ?? stations[0];
  const tab = tabs.find(({ param }) => param !== null && param === params.get("tab"))?.key ?? "station";

  const [priceMode, setPriceMode] = usePriceMode();
  const { progress: saved, source, isReady, saveState, update, retry, moveToAccount } = useHideoutProgress(priceMode);
  const progress = useMemo(() => withStartingLevels(saved, stations), [saved, stations]);
  const [manualDiscount, setManualDiscount] = useFeeDiscount();
  const [isEditing, setIsEditing] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [stationFilter, setStationFilter] = useState<StationFilter>("all");
  const [notice, setNotice] = useState<{ text: string; previous: HideoutProgress } | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const hadIntelligenceCenter = useRef(false);
  const titledStation = useRef(station.slug);
  const [query, setQuery] = useListSearchQuery({ maxLength: 80 });

  const intelligenceCenter = stations.find((entry) => entry.slug === "intelligence-center");
  const hasIntelligenceCenter = intelligenceCenter !== undefined && getBuiltLevel(intelligenceCenter, progress.built) >= 3;
  const hasDiscount = hasIntelligenceCenter || manualDiscount;

  // 정보 수집 시설 3레벨을 짓거나 되돌리면 시세 화면의 수수료 할인도 따라감
  useEffect(() => {
    if (hadIntelligenceCenter.current === hasIntelligenceCenter) return;
    hadIntelligenceCenter.current = hasIntelligenceCenter;
    setManualDiscount(hasIntelligenceCenter);
  }, [hasIntelligenceCenter, setManualDiscount]);

  // 레벨·재료 링크로 들어온 경우. 내용이 나중에 도착해서 브라우저가 스스로 못 찾아감
  useEffect(() => {
    const target = window.location.hash.slice(1);
    if (target === "hideout-level" || target.startsWith("material-")) panel.current?.querySelector(`#${CSS.escape(target)}`)?.scrollIntoView({ block: "start" });
  }, []);

  // 시설은 주소만 바꿔서 옮기므로 제목도 직접 바꿈
  useEffect(() => {
    if (titledStation.current === station.slug) return;
    titledStation.current = station.slug;
    document.title = t.documentTitle(station.name);
  }, [station, t]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 8_000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const summary = useMemo(() => {
    const statuses = stations.map((entry) => getBuildStatus(entry, stations, progress));
    const { items } = getShoppingList(catalog, progress, "remaining");
    const toBuy = items.filter(({ foundInRaid, missing }) => !foundInRaid && missing > 0);
    return {
      total: stations.reduce((sum, { levels }) => sum + levels.length, 0),
      built: stations.reduce((sum, entry) => sum + getBuiltLevel(entry, progress.built), 0),
      buildable: statuses.filter((status) => status === "buildable").length,
      ready: statuses.filter((status) => status === "ready").length,
      items: items.filter(({ missing }) => missing > 0).length,
      cost: items.reduce((sum, { item, foundInRaid, missing }) => sum + (getBuyPrice(item, priceMode, foundInRaid) ?? 0) * missing, 0),
      toBuy: toBuy.length,
      unpriced: toBuy.filter(({ item }) => getBuyPrice(item, priceMode) === null).length,
    };
  }, [catalog, priceMode, progress, stations]);

  // 아직 아무것도 적지 않은 사람에게는 레벨 입력 단추를 눈에 띄게
  const hasRecord = progress.items.length > 0 || progress.built.size > withStartingLevels(emptyProgress, stations).built.size;
  const isNew = isReady && !moveToAccount && !hasRecord;

  const requestedLevel = Number(params.get("level"));
  const level = station.levels.find((entry) => entry.level === requestedLevel)?.level
    ?? getNextLevel(station, progress.built)?.level
    ?? station.levels[station.levels.length - 1].level;

  const change = useCallback((next: HideoutProgress, text?: string) => {
    if (!isReady) return;
    setNotice(text ? { text, previous: progress } : null);
    update(next);
  }, [isReady, progress, update]);

  const openStation = (nextSlug: string, nextLevel?: number) => {
    const url = new URL(window.location.href);
    url.pathname = `/hideout/${nextSlug}`;
    url.search = nextLevel ? `?level=${nextLevel}` : "";
    url.hash = "";
    setIsEditing(false);
    if (url.href !== window.location.href) window.history.pushState(null, "", url);
    // 정보 안에서 다른 시설로 넘어갈 때만. 위쪽 목록에서 고르면 화면은 그대로
    requestAnimationFrame(() => {
      const detail = panel.current?.querySelector("#hideout-level");
      if (detail && detail.getBoundingClientRect().top < 57) detail.scrollIntoView({ block: "start" });
    });
  };

  const openTab = (next: Tab, values: Record<string, string | null> = {}) => {
    setIsEditing(false);
    replaceQueryParams({
      tab: tabs.find(({ key }) => key === next)?.param ?? null,
      q: null, sort: null, level: null, quantity: null, missing: null, inRaid: null, station: null, available: null,
      ...values,
    }, { clearHash: true });
  };

  const changeStationLevel = (stationSlug: string, nextLevel: number) => {
    const { built, added } = setStationLevel(stations, progress.built, stationSlug, nextLevel);
    return { next: { ...progress, built }, added };
  };

  const buildLevel = (nextLevel: number) => {
    const { next, added } = changeStationLevel(station.slug, nextLevel);
    const isNext = getNextLevel(station, progress.built)?.level === nextLevel;
    const paid = isNext ? spendMaterials(next, station.levels[nextLevel - 1]) : next;
    change(paid, [
      t.builtNotice(station.name, nextLevel),
      paid.items !== next.items ? t.spent : "",
      added ? t.added(added) : "",
    ].filter(Boolean).join(" "));
    // 주소에 레벨이 남아 있으면 지은 레벨에 머무르므로 지워서 다음 레벨로
    replaceQueryParams({ level: null }, { clearHash: true });
  };

  const cancelLevel = (fromLevel: number) => {
    change(changeStationLevel(station.slug, fromLevel - 1).next, t.canceledNotice(station.name, fromLevel));
    replaceQueryParams({ level: null }, { clearHash: true });
  };

  const changeOwned = (itemId: string, foundInRaid: boolean, count: number) => change(setOwnedCount(progress, itemId, foundInRaid, count));

  const collectAll = (targetLevel: number) => {
    const materials = station.levels.find((entry) => entry.level === targetLevel)?.materials ?? [];
    change(materials.reduce(
      (next, { itemId, foundInRaid, count }) => getCurrencySign(itemId) || getOwnedCount(next, itemId, foundInRaid) >= count
        ? next : setOwnedCount(next, itemId, foundInRaid, count),
      progress,
    ), t.allCollected);
  };

  const loading = <span className="my-1 inline-block h-6 w-16 rounded bg-gray-300/60 motion-safe:animate-pulse dark:bg-white/10" />;
  const hasPrices = Object.values(catalog.items).some(({ prices }) => prices !== null);
  const tiles = [
    { key: "ready", icon: Hammer, label: t.tiles.ready, value: t.readyCount(summary.buildable), note: summary.ready ? t.needMaterials(summary.ready) : null, open: () => { setStationFilter(summary.buildable ? "buildable" : "ready"); openTab("station"); } },
    { key: "items", icon: ClipboardList, label: t.tiles.items, value: t.itemCount(number.format(summary.items)), open: () => openTab("items", { missing: "1" }) },
    ...(hasPrices ? [{ key: "cost", icon: ShoppingCart, label: t.tiles.cost, value: summary.toBuy > 0 && summary.unpriced === summary.toBuy ? t.noPrice : formatPrice(summary.cost, locale), open: () => openTab("items", { missing: "1", sort: "cost" }) }] : []),
  ];

  return (
    <main className={cn("mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6", locale !== "ja" && "break-keep")}>
      <header className={cn(card, "space-y-4 p-4 sm:p-5")}>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="mr-auto text-3xl font-black">{t.title}</h1>
          <div role="group" aria-label={t.priceMode} className="flex items-center gap-2">
            <span aria-hidden="true" className={cn("hidden text-sm font-semibold sm:inline", muted)}>{t.priceMode}</span>
            <span className={segmentGroup}>
              {(["pvp", "pve", "pvp-season"] as const).map((value) => (
                <button key={value} type="button" aria-pressed={priceMode === value} onClick={() => { setNotice(null); setPriceMode(value); }} className={segment(priceMode === value)}>{t.priceModes[value]}</button>
              ))}
            </span>
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <button type="button" disabled={!isReady || !hasRecord} onClick={() => setIsResetting(true)} className={cn(plainButton, "flex-1 whitespace-nowrap disabled:opacity-50 sm:flex-none")}>
              <RotateCcw size={16} aria-hidden="true" />{t.reset}
            </button>
            <button type="button" aria-pressed={isEditing} disabled={!isReady} onClick={() => { openTab("station"); setIsEditing(!isEditing); }} className={cn(isNew && !isEditing ? cn(primaryButton, "h-10 px-3.5") : plainButton, "flex-1 whitespace-nowrap sm:flex-none")}>
              <PencilLine size={16} aria-hidden="true" />{t.edit}
            </button>
          </div>
        </div>
        <div className="flex items-center gap-3 text-sm font-bold">
          <span>{t.progress}</span>
          <div role="progressbar" aria-label={t.progress} aria-valuemin={0} aria-valuemax={summary.total} aria-valuenow={summary.built} className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-gray-200 dark:bg-white/10">
            <div className="h-full rounded-full bg-emerald-500 motion-safe:transition-[width] motion-safe:duration-300 dark:bg-emerald-400" style={{ width: `${(summary.built / summary.total) * 100}%` }} />
          </div>
          <span className="tabular-nums">{summary.built}/{summary.total}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {tiles.map(({ key, icon: Icon, label, value, note, open }) => (
            <button key={key} type="button" onClick={open} className={cn("rounded-lg border border-line bg-surface-elevated px-3.5 py-2.5 text-left hover:border-gray-400 max-sm:last:odd:col-span-2 dark:hover:border-white/30", focusRing)}>
              <span className={cn("flex items-center gap-1.5 text-sm font-bold", muted)}><Icon size={15} aria-hidden="true" className="hidden shrink-0 sm:block" />{label}</span>
              <span className="flex flex-wrap items-baseline gap-x-2.5">
                <span className="text-xl font-extrabold tracking-tight tabular-nums sm:text-2xl">{source === "loading" ? loading : value}</span>
                {note && source !== "loading" && <span className={cn("text-xs font-semibold tabular-nums", muted)}>{note}</span>}
              </span>
            </button>
          ))}
        </div>
        <div aria-live="polite" className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
          {source === "error" || saveState === "error" ? (
            <>
              <span className="font-bold text-red-700 dark:text-red-300">{source === "error" ? t.save.loadError : t.save.error}</span>
              <button type="button" onClick={retry} className={cn(plainButton, "h-9 px-3")}><RotateCcw size={15} aria-hidden="true" />{t.save.retry}</button>
            </>
          ) : moveToAccount ? (
            <>
              <span>{t.save.move}</span>
              <button type="button" onClick={() => { setNotice(null); moveToAccount(); }} className={cn(plainButton, "h-9 px-3")}>{t.save.moveButton}</button>
            </>
          ) : (
            <span className={muted}>
              {source === "loading" ? t.save.loading
                : source === "account" ? { idle: t.save.account, saving: t.save.saving, saved: t.save.saved, error: "" }[saveState]
                  : `${t.save.browser} ${t.save.login}`}
            </span>
          )}
        </div>
      </header>

      <HorizontalAdBanner className="my-7!" />

      <div role="tablist" aria-label={t.tabsLabel} className="flex gap-1 border-b border-line">
        {tabs.map(({ key }, index) => {
          const isSelected = key === tab;
          return (
            <button
              key={key}
              id={`hideout-tab-${key}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls="hideout-panel"
              tabIndex={isSelected ? 0 : -1}
              onClick={() => openTab(key)}
              onKeyDown={(event) => {
                const next = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
                if (next === undefined) return;
                event.preventDefault();
                openTab(tabs[next].key);
                event.currentTarget.parentElement?.querySelectorAll<HTMLElement>("[role=tab]")[next].focus();
              }}
              className={cn(
                "-mb-px border-b-2 px-3 py-2.5 text-base max-[350px]:px-2 max-[350px]:text-sm whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:px-5",
                isSelected ? "border-orange-500 font-extrabold" : "border-transparent font-semibold text-gray-600 hover:text-foreground dark:text-gray-300",
              )}
            >
              {t.tabs[key]}
            </button>
          );
        })}
      </div>

      <div ref={panel} id="hideout-panel" role="tabpanel" aria-labelledby={`hideout-tab-${tab}`} className={cn(tab === "station" && !isEditing && "min-h-dvh", source === "error" && "opacity-60")}>
        {tab === "station" && isEditing && (
          <LevelEditor
            stations={stations}
            built={progress.built}
            disabled={!isReady}
            onChange={(stationSlug, nextLevel) => change(changeStationLevel(stationSlug, nextLevel).next)}
            onClose={() => setIsEditing(false)}
            t={t}
          />
        )}
        {tab === "station" && !isEditing && (
          <div className="space-y-5">
            <StationList stations={stations} progress={progress} selected={station.slug} filter={stationFilter} onFilterChange={setStationFilter} onSelect={openStation} t={t} />
            <StationDetail
              key={station.id}
              station={station}
              level={level}
              catalog={catalog}
              progress={progress}
              priceMode={priceMode}
              feeDiscount={hasDiscount ? intelligenceCenterDiscount : 0}
              disabled={!isReady}
              onLevelChange={(next) => replaceQueryParams({ level: String(next) }, { clearHash: true })}
              onStationChange={openStation}
              onBuild={buildLevel}
              onCancel={cancelLevel}
              onOwnedChange={changeOwned}
              onCollectAll={collectAll}
              onShowCrafts={() => openTab("crafts", { station: station.slug })}
              locale={locale}
              t={t}
            />
            <HorizontalAdBanner placement="content" />
          </div>
        )}
        {tab === "items" && (
          <ItemList
            catalog={catalog}
            progress={progress}
            priceMode={priceMode}
            filters={{
              query,
              scope: itemScopes.find((value) => value === params.get("quantity")) ?? "remaining",
              sort: pick(itemSorts, params.get("sort")),
              onlyFoundInRaid: params.get("inRaid") === "1",
              onlyMissing: params.get("missing") === "1",
            }}
            onQueryChange={setQuery}
            onFilterChange={(filters) => replaceQueryParams({
              ...(filters.scope && { quantity: filters.scope === "remaining" ? null : filters.scope }),
              ...(filters.sort && { sort: filters.sort === itemSorts[0] ? null : filters.sort }),
              ...(filters.onlyFoundInRaid !== undefined && { inRaid: filters.onlyFoundInRaid ? "1" : null }),
              ...(filters.onlyMissing !== undefined && { missing: filters.onlyMissing ? "1" : null }),
            })}
            onStationChange={openStation}
            onOwnedChange={changeOwned}
            disabled={!isReady}
            locale={locale}
            t={t}
          />
        )}
        {tab === "crafts" && (
          <CraftList
            catalog={catalog}
            progress={progress}
            priceMode={priceMode}
            hasDiscount={hasDiscount}
            isDiscountFixed={hasIntelligenceCenter}
            onDiscountChange={setManualDiscount}
            onOwnedChange={changeOwned}
            disabled={!isReady}
            filters={{
              query,
              station: stations.find((entry) => entry.slug === params.get("station"))?.slug ?? null,
              sort: pick(craftSorts, params.get("sort")),
              onlyAvailable: params.get("available") === "1",
            }}
            onQueryChange={setQuery}
            onFilterChange={(filters) => replaceQueryParams({
              ...(filters.station !== undefined && { station: filters.station }),
              ...(filters.sort && { sort: filters.sort === craftSorts[0] ? null : filters.sort }),
              ...(filters.onlyAvailable !== undefined && { available: filters.onlyAvailable ? "1" : null }),
            })}
            locale={locale}
            t={t}
          />
        )}
      </div>

      {isResetting && (
        <ModalDialog role="alertdialog" label={t.reset} descriptionId="hideout-reset-note" onDismiss={() => setIsResetting(false)} dismissOnBackdrop className={cn("max-w-sm", locale !== "ja" && "break-keep")}>
          <h2 className="text-lg font-extrabold">{t.resetTitle(t.priceModes[priceMode])}</h2>
          <p id="hideout-reset-note" className={cn("mt-1.5 text-sm", muted)}>{t.resetNote}</p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => setIsResetting(false)} className={cn(plainButton, "h-11")}>{t.keep}</button>
            <button
              type="button"
              onClick={() => {
                setIsResetting(false);
                change(withStartingLevels(emptyProgress, stations), t.resetNotice(t.priceModes[priceMode]));
                replaceQueryParams({ level: null }, { clearHash: true });
              }}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-red-700 px-5 text-sm font-extrabold text-white hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {t.resetConfirm}
            </button>
          </div>
        </ModalDialog>
      )}

      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 flex justify-center px-4">
        {notice && (
          <div className="pointer-events-auto flex max-w-xl items-center gap-3 rounded-lg bg-gray-900 py-2.5 pr-2 pl-4 text-sm font-medium text-white shadow-lg dark:bg-gray-100 dark:text-gray-900">
            <span className="min-w-0">{notice.text}</span>
            <button type="button" onClick={() => change(notice.previous)} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md px-2.5 font-extrabold text-orange-300 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-accent dark:text-orange-700 dark:hover:bg-black/5"><Undo2 size={16} aria-hidden="true" />{t.undo}</button>
            <button type="button" aria-label={t.close} onClick={() => setNotice(null)} className="grid size-9 shrink-0 place-items-center rounded-md hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-accent dark:hover:bg-black/5"><X size={16} aria-hidden="true" /></button>
          </div>
        )}
      </div>
    </main>
  );
}
