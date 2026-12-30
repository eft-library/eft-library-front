import { apiGet } from "@/lib/api/api-client";
import { staticJsonGet, staticJsonGetWithFallback } from "@/lib/api/static-json-client";
import { getPriceSearchEndpoint } from "@/lib/config/api-endpoints";
import type { PriceMode, PriceSearchItem, PriceSearchResponse } from "@/types/api/price";

export type PriceIndexItem = Omit<PriceSearchItem, "history_by_type" | "trader_prices"> & {
  trend_by_type: Record<PriceMode, number[]>;
};

export type PriceDetailItem = Pick<PriceSearchItem, "history_by_type" | "trader_prices">;

const oneHour = 60 * 60;
const remotePageSize = 20;

/** 전체 아이템 + 지금 시즌 시세 (한 시간마다 새로 만드는 파일) */
export function fetchPriceIndex() {
  return staticJsonGet<PriceIndexItem[]>("price", "/static/price/v3/search-index.json", {
    revalidate: oneHour,
  });
}

/** 지난 시즌이거나 위 파일이 없을 때: API 에서 한 쪽씩 */
export function fetchPricePage(page: number, word: string, seasonId?: string) {
  return apiGet<PriceSearchResponse>(getPriceSearchEndpoint(page, remotePageSize, word, seasonId));
}

export function toIndexItem(item: PriceSearchItem): PriceIndexItem & PriceDetailItem {
  const trend = (mode: PriceMode) => item.history_by_type[mode].slice(-8).map(({ price }) => price);
  return { ...item, trend_by_type: { pvp: trend("pvp"), pve: trend("pve"), "pvp-season": trend("pvp-season") } };
}

/** 상인별 값과 14일 기록 */
export async function fetchPriceDetail({ normalized_name: slug, name_en: name }: Pick<PriceIndexItem, "normalized_name" | "name_en">) {
  const item = await staticJsonGetWithFallback<PriceSearchItem>("price", `/static/price/v3/details/${slug}.json`, {
    preferApiInDevelopment: false,
    revalidate: oneHour,
    fallback: async () => {
      const response = await apiGet<PriceSearchResponse>(getPriceSearchEndpoint(1, remotePageSize, name));
      const match = response.data.find((entry) => entry.normalized_name === slug);
      if (!match) throw new Error(`Price search returned no exact match for ${slug}`);
      return match;
    },
  });

  if (item.normalized_name !== slug) throw new Error(`Price detail returned a different item for ${slug}`);
  return item;
}
