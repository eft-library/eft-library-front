import type { PriceMode } from "@/types/api/price";

export interface HideoutItemPrice {
  flea_market_price: number | null;
  highest_trader_price: number | null;
  highest_trader_id: string | null;
}

export type HideoutPriceMode = PriceMode;

export interface HideoutItem {
  id: string;
  name: string;
  /** 화면 언어와 다른 영어 이름 (검색용) */
  english: string | null;
  slug: string;
  image: string;
  /** 창고에서 차지하는 칸 */
  width: number;
  height: number;
  /** 시세 파일을 못 읽었으면 null */
  prices: Record<HideoutPriceMode, HideoutItemPrice | null> | null;
}

export interface HideoutMaterial {
  /** 요구 조건 id. 예전 링크의 #material-<id> 로도 씀 */
  id: string;
  itemId: string;
  count: number;
  foundInRaid: boolean;
}

export interface HideoutBonusModel {
  type: string;
  value: number;
  skill: string | null;
}

export interface HideoutCraftModel {
  id: string;
  itemId: string;
  count: number;
  seconds: number;
  /** tool: 없어지지 않고 돌아오는 도구 */
  needs: { itemId: string; count: number; tool: boolean }[];
  quests: { name: string; slug: string }[];
}

export interface HideoutLevel {
  id: string;
  level: number;
  seconds: number;
  /** 먼저 지어야 하는 다른 시설 */
  stations: { slug: string; level: number }[];
  traders: { id: string; name: string; image: string | null; level: number }[];
  skills: { name: string; level: number }[];
  materials: HideoutMaterial[];
  bonuses: HideoutBonusModel[];
  crafts: HideoutCraftModel[];
}

export interface HideoutStation {
  id: string;
  slug: string;
  name: string;
  levels: HideoutLevel[];
}

export interface HideoutCatalog {
  stations: HideoutStation[];
  items: Record<string, HideoutItem>;
}
