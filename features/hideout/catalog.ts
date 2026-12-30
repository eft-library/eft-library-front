import "server-only";

import { cacheLife } from "next/cache";

import { getAllQuests } from "@/features/quest/api";
import type { Locale } from "@/i18n/config";
import { staticJsonGet } from "@/lib/api/static-json-client";
import type { LocalizedName } from "@/types/api/home";
import type { PriceSearchItem, PriceSummaryRow } from "@/types/api/price";
import { craftTools, craftUnlockQuests } from "./craft-extra";
import { getHideoutDetail, getHideoutStations } from "./server-api";
import type { HideoutCatalog, HideoutItem, HideoutItemPrice, HideoutStation } from "./types";

// 인게임 은신처의 시설 번호 순서. 여기 없는 새 시설은 뒤에 붙음
const stationOrder = [
  "vents", "security", "lavatory", "stash", "generator", "heating", "water-collector", "medstation", "nutrition-unit",
  "rest-space", "workbench", "intelligence-center", "shooting-range", "library", "scav-case", "illumination", "hall-of-fame",
  "air-filtering-unit", "solar-power", "booze-generator", "bitcoin-farm", "christmas-tree", "defective-wall", "gym",
  "weapon-rack", "gear-rack", "cultist-circle",
];

// API 에 번역이 비어 있는 이름 (인게임 표기)
const missingNames: Record<string, { ko: string; ja: string }> = {
  "Christmas Tree": { ko: "크리스마스 트리", ja: "クリスマスツリー" },
  Vitality: { ko: "활력", ja: "生命力" },
};

function getName(value: LocalizedName, locale: Locale) {
  const name = locale === "en" ? value.name_en : value[`name_${locale}`] || missingNames[value.name_en]?.[locale] || value.name_en;
  // 이름에 섞여 들어온 제어 문자 제거 (예: CPU 쿨러)
  return name.replace(/\p{Cc}/gu, "").trim();
}

function toPrice(summary: PriceSummaryRow | null): HideoutItemPrice | null {
  return summary && {
    flea_market_price: summary.flea_market_price,
    highest_trader_price: summary.highest_trader_price,
    highest_trader_id: summary.highest_trader_id,
  };
}

/** 시세 파일(한 시간마다 새로 만듦)에서 가격만. 없으면 가격 없이 보여 줌 */
async function readPrices() {
  try {
    const items = await staticJsonGet<Pick<PriceSearchItem, "id" | "prices">[]>("price", "/static/price/v3/search-index.json");
    return new Map(items.map(({ id, prices }) => [id, {
      pvp: toPrice(prices.pvp), pve: toPrice(prices.pve), "pvp-season": toPrice(prices["pvp-season"]),
    }]));
  } catch (error) {
    console.warn("[hideout] prices are unavailable", error);
    return null;
  }
}

/** 은신처 화면이 쓰는 자료 한 묶음: 시설 27곳의 모든 레벨과 나오는 아이템의 이름·시세 */
export async function getHideoutCatalog(locale: Locale): Promise<HideoutCatalog> {
  "use cache";

  const { hideout_list: summaries } = await getHideoutStations();
  const [details, quests, prices] = await Promise.all([
    Promise.all(summaries.map(({ normalized_name }) => getHideoutDetail(normalized_name))),
    getAllQuests().catch(() => null),
    readPrices(),
  ]);
  // 다 읽었으면 1시간, 시세나 퀘스트를 못 읽었으면 1분 뒤에 다시 읽음
  if (prices && quests) cacheLife("hours");
  else cacheLife("minutes");

  const questById = new Map((quests ?? []).map((quest) => [quest.id, quest]));
  const slugById = new Map(summaries.map(({ id, normalized_name }) => [id, normalized_name]));
  const items: Record<string, HideoutItem> = {};

  const addItem = (id: string, source: LocalizedName & { normalized_name: string; image: string; width: number; height: number }) => {
    if (!items[id]) {
      const name = getName(source, locale);
      items[id] = {
        id,
        name,
        english: name.includes(source.name_en) ? null : source.name_en,
        slug: source.normalized_name,
        image: source.image,
        width: source.width,
        height: source.height,
        prices: prices?.get(id) ?? null,
      };
    }
    return id;
  };

  const stations = details.map(({ master, levels }): HideoutStation => ({
    id: master.id,
    slug: master.normalized_name,
    name: getName(master, locale),
    levels: [...levels].sort((left, right) => left.hideout_level - right.hideout_level).map((level) => ({
      id: level.id,
      level: level.hideout_level,
      seconds: level.construction_time,
      stations: level.station_require.flatMap(({ require_master_id, station_level }) => {
        const slug = slugById.get(require_master_id);
        return slug && slug !== master.normalized_name ? [{ slug, level: station_level }] : [];
      }),
      traders: level.trader_require.map((trader) => ({
        id: trader.trader_id,
        name: getName(trader, locale),
        image: trader.image ?? null,
        level: trader.trader_level,
      })),
      skills: level.skill_require.map((skill) => ({ name: getName(skill, locale), level: skill.require_level })),
      materials: level.item_require.map((item) => ({
        id: item.id,
        itemId: addItem(item.item_id, item),
        count: item.quantity,
        foundInRaid: item.in_raid,
      })),
      bonuses: level.bonus.map(({ bonus_type, bonus_value, skill_name_en }) => ({ type: bonus_type, value: bonus_value ?? 0, skill: skill_name_en })),
      crafts: level.crafts.map((craft) => ({
        id: craft.id,
        itemId: addItem(craft.reward_item_id, craft),
        count: craft.reward_quantity,
        seconds: craft.duration,
        needs: craft.require_items.map((item) => ({
          itemId: addItem(item.item_id, item),
          count: item.quantity,
          tool: craftTools[craft.id]?.includes(item.item_id) ?? false,
        })),
        quests: (craftUnlockQuests[craft.id] ?? []).flatMap((id) => {
          const quest = questById.get(id);
          return quest ? [{ name: getName(quest, locale), slug: quest.normalized_name }] : [];
        }),
      })),
    })),
  }));

  const order = (slug: string) => stationOrder.indexOf(slug) + 1 || stationOrder.length + 1;
  stations.sort((left, right) => order(left.slug) - order(right.slug));
  return { stations, items };
}
