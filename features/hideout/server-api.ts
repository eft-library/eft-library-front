import "server-only";

import { cacheLife } from "next/cache";

import { apiGet } from "@/lib/api/api-client";
import { apiEndpoints } from "@/lib/config/api-endpoints";
import type { HideoutCatalogResponse, HideoutDetailResponse } from "@/types/api/hideout";

function normalizeCraftDurations(response: HideoutDetailResponse): HideoutDetailResponse {
  const durations = response.levels.flatMap((level) =>
    level.crafts.map((craft) => craft.duration)
  );
  const usesKiloseconds = durations.length > 0 && Math.max(...durations) < 1000;

  if (!usesKiloseconds) {
    return response;
  }

  return {
    ...response,
    levels: response.levels.map((level) => ({
      ...level,
      crafts: level.crafts.map((craft) => ({
        ...craft,
        duration: Number((craft.duration * 1000).toFixed(6)),
      })),
    })),
  };
}

export async function getHideoutCatalogData() {
  "use cache";
  cacheLife("days");

  const catalog = await apiGet<HideoutCatalogResponse>(apiEndpoints.hideoutCatalog, {
    cache: "no-store",
    revalidate: 0,
  });
  return catalog.map(normalizeCraftDurations);
}

