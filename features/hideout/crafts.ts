import { getSellOptions } from "@/features/price/selling";
import { getBuyPrice } from "./progress";
import type { HideoutCatalog, HideoutCraftModel, HideoutPriceMode, HideoutStation } from "./types";

export interface CraftEntry {
  craft: HideoutCraftModel;
  station: HideoutStation;
  level: number;
}

export function getAllCrafts(stations: HideoutStation[]): CraftEntry[] {
  return stations.flatMap((station) =>
    station.levels.flatMap(({ level, crafts }) => crafts.map((craft) => ({ craft, station, level }))),
  );
}

export const bitcoinFarmSlug = "bitcoin-farm";

/** 비트코인 하나에 걸리는 시간은 그래픽 카드 수에 따라 줄어듦 (위키 Hideout 문서의 공식, 1장이 기본 시간) */
export function withBitcoinCards(entry: CraftEntry, cards: number): CraftEntry {
  if (entry.station.slug !== bitcoinFarmSlug) return entry;
  return { ...entry, craft: { ...entry.craft, seconds: entry.craft.seconds / (1 + (cards - 1) * 0.041225) } };
}

/** 재료를 플리 최저가로 사서 만들고, 플리마켓(수수료 뺌)과 상인 중 더 받는 쪽에 팔았을 때 */
export function getCraftProfit(craft: HideoutCraftModel, items: HideoutCatalog["items"], mode: HideoutPriceMode, feeDiscount: number) {
  let cost: number | null = 0;
  for (const { itemId, count, tool } of craft.needs) {
    if (tool) continue;
    const price = getBuyPrice(items[itemId], mode);
    if (price === null) {
      cost = null;
      break;
    }
    cost += price * count;
  }

  const summary = items[craft.itemId].prices?.[mode];
  const sell = summary ? getSellOptions(summary, feeDiscount) : null;
  const revenue = sell?.winner ? Math.max(sell.fleaNet ?? 0, sell.trader ?? 0) * craft.count : null;
  const profit = cost === null || revenue === null ? null : Math.round(revenue - cost);

  return {
    cost: cost === null ? null : Math.round(cost),
    revenue: revenue === null ? null : Math.round(revenue),
    soldTo: sell?.winner ?? null,
    traderId: summary?.highest_trader_id ?? null,
    profit,
    hourly: profit === null || craft.seconds <= 0 ? null : Math.round((profit / craft.seconds) * 3_600),
  };
}

export type CraftProfit = ReturnType<typeof getCraftProfit>;
