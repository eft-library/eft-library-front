import type { ApiEnvelope } from "@/lib/api/api-client";
import { apiEndpoints, getBattlePassDetailEndpoint } from "@/lib/config/api-endpoints";
import { getApiBaseUrl } from "@/lib/config/app-env";
import type { BattlePassData, BattlePassSeason } from "@/types/api/battle-pass";

async function getBattlePass<T>(path: string) {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    next: { revalidate: 60 },
  });

  if (!response.ok) {
    throw new Error(`Battle pass API request failed: ${response.status}`);
  }

  const result = (await response.json()) as ApiEnvelope<T>;
  return result.data;
}

export function getActiveBattlePass() {
  return getBattlePass<BattlePassData>(apiEndpoints.battlePassActive);
}

export function getBattlePassDetail(seasonCode: string) {
  return getBattlePass<BattlePassData>(getBattlePassDetailEndpoint(seasonCode));
}

export function getBattlePassSeasons() {
  return getBattlePass<BattlePassSeason[]>(apiEndpoints.battlePassSeasons);
}
