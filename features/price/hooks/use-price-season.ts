"use client";

import { useSearchParams } from "next/navigation";
import { replaceQueryParams } from "@/lib/utils/replace-query-params";
import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api/api-client";
import { priceSeasonsEndpoint } from "@/lib/config/api-endpoints";
import type { PriceSeason } from "@/types/api/price";

export function usePriceSeason() {
  const selection = useSearchParams().get("season");
  const query = useQuery({
    queryKey: ["price-seasons"],
    queryFn: () => apiGet<PriceSeason[]>(priceSeasonsEndpoint),
    staleTime: 5 * 60 * 1000,
  });
  const seasonId =
    (selection && (!query.data || query.data.some(({ id }) => id === selection)) ? selection : undefined)
    ?? query.data?.find((season) => season.is_current)?.id;
  return {
    ...query,
    seasonId,
    setSeasonId: (id: string | undefined) => replaceQueryParams({ season: id ?? null, page: null }),
  };
}
