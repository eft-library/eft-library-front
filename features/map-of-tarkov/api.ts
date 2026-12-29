import { cacheLife } from "next/cache";

import { apiGet } from "@/lib/api/api-client";
import { getMapOfTarkovDetailEndpoint } from "@/lib/config/api-endpoints";
import type { MapOfTarkovDetailResponse } from "@/types/api/map-of-tarkov";

export async function getMapOfTarkovDetail(normalizedName: string) {
  "use cache";
  cacheLife("days");

  // Cache the validated result above, since HTTP 200 can also carry a FAIL envelope.
  return apiGet<MapOfTarkovDetailResponse>(getMapOfTarkovDetailEndpoint(normalizedName), {
    cache: "no-store",
    revalidate: 0,
  });
}
