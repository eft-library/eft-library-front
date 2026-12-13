import "server-only";

import { cacheLife } from "next/cache";

import { apiGet } from "@/lib/api/api-client";
import {
  getQuestDetailEndpoint,
  getQuestListWithTraderEndpoint,
  questEndpoints,
} from "@/lib/config/api-endpoints";
import type {
  QuestCompletionGraphNode,
  QuestDetailResponse,
  QuestFeedEntry,
  QuestListEntry,
  QuestListWithTraderResponse,
} from "@/types/api/quest";

export async function getAllQuests() {
  "use cache";
  cacheLife("days");

  return apiGet<QuestListEntry[]>(questEndpoints.all, {
    revalidate: 60 * 60 * 24,
  });
}

export async function getQuestFeed() {
  "use cache";
  cacheLife("days");

  return apiGet<QuestFeedEntry[]>(questEndpoints.feed, {
    revalidate: 60 * 60 * 24,
  });
}

export async function getQuestCompletionGraph() {
  "use cache";
  cacheLife("days");

  return apiGet<QuestCompletionGraphNode[]>(questEndpoints.completionGraph, {
    revalidate: 60 * 60 * 24,
  });
}

export async function getQuestListWithTrader(traderNormalizedName: string) {
  "use cache";
  cacheLife({ stale: 300, revalidate: 60 * 30, expire: 60 * 60 * 24 });

  const endpoint = getQuestListWithTraderEndpoint(traderNormalizedName);
  const data = await apiGet<QuestListWithTraderResponse>(endpoint, { revalidate: 60 * 30 });

  // Current V3 includes live_map_point on every objective, even when it is null.
  const hasLegacyObjectives = data.quest_list.some(({ objectives }) =>
    objectives.some((objective) => objective.live_map_point === undefined),
  );
  if (!hasLegacyObjectives) return data;

  try {
    return await apiGet<QuestListWithTraderResponse>(endpoint, { revalidate: 0 });
  } catch {
    return data;
  }
}

export async function getQuestDetail(normalizedName: string) {
  "use cache";
  cacheLife({ stale: 300, revalidate: 60 * 30, expire: 60 * 60 * 24 });

  return apiGet<QuestDetailResponse>(getQuestDetailEndpoint(normalizedName), {
    revalidate: 60 * 30,
  });
}
