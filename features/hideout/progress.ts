import type { HideoutUserItem } from "@/types/api/hideout";
import type { HideoutCatalog, HideoutItem, HideoutLevel, HideoutMaterial, HideoutPriceMode, HideoutStation } from "./types";

/** 계정 API 와 같은 모양으로 저장: 지은 레벨 id 와 가진 재료 */
export interface HideoutProgress {
  built: ReadonlySet<string>;
  items: readonly HideoutUserItem[];
}

export const emptyProgress: HideoutProgress = { built: new Set(), items: [] };
export const maxItemCount = 999;

/**
 * 게임 모드마다 은신처가 따로라서 기록도 따로. 저장하는 곳은 하나뿐이라 PVP 가 아닌 기록은 id 앞에 모드를 붙임
 * (붙이지 않은 id 는 전부 PVP: 모드를 나누기 전에 저장한 기록이 그대로 PVP 로 이어짐)
 */
const modePrefixes: Record<HideoutPriceMode, string> = { pvp: "", pve: "pve:", "pvp-season": "pvp-season:" };

function isModeId(id: string, mode: HideoutPriceMode) {
  return mode === "pvp" ? !id.includes(":") : id.startsWith(modePrefixes[mode]);
}

/** 저장된 전체 기록에서 한 모드 것만 */
export function getModeProgress(all: HideoutProgress, mode: HideoutPriceMode): HideoutProgress {
  const { length } = modePrefixes[mode];
  return {
    built: new Set([...all.built].filter((id) => isModeId(id, mode)).map((id) => id.slice(length))),
    items: all.items.filter(({ id }) => isModeId(id, mode)).map((item) => ({ ...item, id: item.id.slice(length) })),
  };
}

/** 한 모드 기록만 바꾸고 다른 모드 기록은 그대로 둠 */
export function setModeProgress(all: HideoutProgress, mode: HideoutPriceMode, { built, items }: HideoutProgress): HideoutProgress {
  const prefix = modePrefixes[mode];
  return {
    built: new Set([...[...all.built].filter((id) => !isModeId(id, mode)), ...[...built].map((id) => prefix + id)]),
    items: [...all.items.filter(({ id }) => !isModeId(id, mode)), ...items.map((item) => ({ ...item, id: prefix + item.id }))],
  };
}

// 은신처 건설에 드는 돈 (루블·달러·유로). 개수를 세는 재료와 따로 보여 줌
const currencySigns: Readonly<Record<string, string>> = {
  "5449016a4bdc2d6f028b456f": "₽",
  "5696686a4bdc2da3298b456a": "$",
  "569668774bdc2da2298b4568": "€",
};

export function getCurrencySign(itemId: string) {
  return currencySigns[itemId] ?? null;
}

/** 재료도 조건도 없이 처음부터 있는 레벨 (창고 1레벨) */
export function isStartingLevel({ level, seconds, stations, traders, skills, materials }: HideoutLevel) {
  return level === 1 && !seconds && !stations.length && !traders.length && !skills.length && !materials.length;
}

export function withStartingLevels(progress: HideoutProgress, stations: HideoutStation[]): HideoutProgress {
  const missing = stations.flatMap(({ levels }) => levels.filter((level) => isStartingLevel(level) && !progress.built.has(level.id)));
  return missing.length ? { ...progress, built: new Set([...progress.built, ...missing.map(({ id }) => id)]) } : progress;
}

export function getOwnedCount(progress: HideoutProgress, itemId: string, foundInRaid: boolean) {
  return progress.items.find((item) => item.id === itemId && item.found_in_raid === foundInRaid)?.count ?? 0;
}

/** 비트코인 채굴에 꽂은 그래픽 카드 수. 가진 재료와 같은 자리에 적어서 모드별 저장·초기화·되돌리기가 똑같이 됨 */
export const bitcoinCardsId = "bitcoin-farm-cards";
export const maxBitcoinCards = 50;

export function getBitcoinCards(progress: HideoutProgress) {
  return Math.min(maxBitcoinCards, Math.max(1, getOwnedCount(progress, bitcoinCardsId, false)));
}

export function setOwnedCount(progress: HideoutProgress, itemId: string, foundInRaid: boolean, count: number): HideoutProgress {
  const next = Math.min(maxItemCount, Math.max(0, Math.trunc(count) || 0));
  const rest = progress.items.filter((item) => item.id !== itemId || item.found_in_raid !== foundInRaid);
  return { ...progress, items: next ? [...rest, { id: itemId, count: next, found_in_raid: foundInRaid }] : rest };
}

export function getBuiltLevel(station: HideoutStation, built: ReadonlySet<string>) {
  return station.levels.findLast(({ id }) => built.has(id))?.level ?? 0;
}

export function getNextLevel(station: HideoutStation, built: ReadonlySet<string>) {
  const current = getBuiltLevel(station, built);
  return station.levels.find(({ level }) => level > current) ?? null;
}

export type StationStatus = "done" | "ready" | "blocked";

export function getUnmetStations(level: HideoutLevel, stations: HideoutStation[], built: ReadonlySet<string>) {
  return level.stations.filter((need) => {
    const station = stations.find(({ slug }) => slug === need.slug);
    return station !== undefined && getBuiltLevel(station, built) < need.level;
  });
}

export function getStationStatus(station: HideoutStation, stations: HideoutStation[], built: ReadonlySet<string>): StationStatus {
  const next = getNextLevel(station, built);
  if (!next) return "done";
  return getUnmetStations(next, stations, built).length ? "blocked" : "ready";
}

/** 재료를 다 모았는지. 돈·상인 레벨·스킬은 여기서 알 수 없어서 빼고 봄 */
export function hasAllMaterials(level: HideoutLevel, progress: HideoutProgress) {
  return level.materials.every(({ itemId, count, foundInRaid }) => getCurrencySign(itemId) || getOwnedCount(progress, itemId, foundInRaid) >= count);
}

/** ready 를 재료까지 다 모은 곳(buildable)과 재료가 모자란 곳(ready)으로 나눔 */
export type BuildStatus = StationStatus | "buildable";

export function getBuildStatus(station: HideoutStation, stations: HideoutStation[], progress: HideoutProgress): BuildStatus {
  const status = getStationStatus(station, stations, progress.built);
  const next = getNextLevel(station, progress.built);
  return status === "ready" && next && hasAllMaterials(next, progress) ? "buildable" : status;
}

/**
 * 시설 레벨을 바꿈. 올릴 때는 그 레벨에 꼭 필요한 다른 시설도 지은 것으로 표시
 * (창고는 게임 에디션에 따라 처음부터 높을 수 있어서 다른 시설을 건드리지 않음)
 */
export function setStationLevel(stations: HideoutStation[], built: ReadonlySet<string>, slug: string, level: number) {
  const next = new Set(built);
  const target = stations.find((station) => station.slug === slug);
  for (const entry of target?.levels ?? []) if (entry.level > level) next.delete(entry.id);

  let added = 0;
  const raise = (stationSlug: string, to: number) => {
    const station = stations.find((entry) => entry.slug === stationSlug);
    for (const entry of station?.levels ?? []) {
      if (entry.level > to || next.has(entry.id)) continue;
      next.add(entry.id);
      if (stationSlug !== slug) added += 1;
      if (stationSlug !== "stash") for (const need of entry.stations) raise(need.slug, need.level);
    }
  };
  raise(slug, level);
  return { built: next, added };
}

/** 지은 레벨에 들어간 재료를 가진 재료에서 뺌 */
export function spendMaterials(progress: HideoutProgress, level: HideoutLevel) {
  return level.materials.reduce(
    (next, { itemId, foundInRaid, count }) => {
      const owned = getOwnedCount(next, itemId, foundInRaid);
      return owned ? setOwnedCount(next, itemId, foundInRaid, owned - count) : next;
    },
    progress,
  );
}

export interface ShoppingItem {
  key: string;
  item: HideoutItem;
  foundInRaid: boolean;
  total: number;
  owned: number;
  missing: number;
  uses: { station: HideoutStation; level: number; count: number }[];
}

export type ShoppingScope = "remaining" | "next" | "total";

export function getScopeLevels(stations: HideoutStation[], built: ReadonlySet<string>, scope: ShoppingScope) {
  return stations.flatMap((station) => {
    if (scope === "total") return station.levels.map((level) => ({ station, level }));
    if (scope === "next") {
      const next = getNextLevel(station, built);
      return next && getStationStatus(station, stations, built) === "ready" ? [{ station, level: next }] : [];
    }
    const current = getBuiltLevel(station, built);
    return station.levels.filter(({ level }) => level > current).map((level) => ({ station, level }));
  });
}

/** 여러 레벨에 흩어진 재료를 아이템별로 합침. 돈은 따로 */
export function getShoppingList(catalog: HideoutCatalog, progress: HideoutProgress, scope: ShoppingScope) {
  const list = new Map<string, ShoppingItem>();
  const money = new Map<string, number>();
  for (const { station, level } of getScopeLevels(catalog.stations, progress.built, scope)) {
    for (const { itemId, count, foundInRaid } of level.materials) {
      const sign = getCurrencySign(itemId);
      if (sign) {
        money.set(sign, (money.get(sign) ?? 0) + count);
        continue;
      }
      const key = `${itemId}:${foundInRaid}`;
      const entry = list.get(key) ?? {
        key, item: catalog.items[itemId], foundInRaid, total: 0, missing: 0, uses: [],
        owned: getOwnedCount(progress, itemId, foundInRaid),
      };
      entry.total += count;
      entry.missing = Math.max(0, entry.total - entry.owned);
      entry.uses.push({ station, level: level.level, count });
      list.set(key, entry);
    }
  }
  const signs = Object.values(currencySigns);
  return { items: [...list.values()], money: [...money].sort(([left], [right]) => signs.indexOf(left) - signs.indexOf(right)) };
}

/** 플리마켓에서 살 때 값. 인레이드 재료는 살 수 없으므로 null */
export function getBuyPrice(item: HideoutItem, mode: HideoutPriceMode, foundInRaid = false) {
  return foundInRaid ? null : item.prices?.[mode]?.flea_market_price ?? null;
}

/** 이 레벨을 짓는 데 더 사야 하는 재료값 */
export function getMaterialCost(materials: HideoutMaterial[], catalog: HideoutCatalog, progress: HideoutProgress, mode: HideoutPriceMode) {
  let cost = 0;
  let unknown = 0;
  for (const { itemId, count, foundInRaid } of materials) {
    if (getCurrencySign(itemId) || foundInRaid) continue;
    const missing = Math.max(0, count - getOwnedCount(progress, itemId, false));
    if (!missing) continue;
    const price = getBuyPrice(catalog.items[itemId], mode);
    if (price === null) unknown += 1;
    else cost += price * missing;
  }
  return { cost, unknown };
}
