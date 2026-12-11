import "server-only";

import { cacheLife } from "next/cache";
import { getQuestDetail } from "@/features/quest/api";
import { rebirthLevels } from "./checklist";

import { apiGet } from "@/lib/api/api-client";
import { apiEndpoints } from "@/lib/config/api-endpoints";
import type { RoadmapResponse } from "@/types/api/roadmap";

export async function getRoadmap() {
  "use cache";
  cacheLife("days");

  return apiGet<RoadmapResponse>(apiEndpoints.roadmap, {
    revalidate: 60 * 60 * 24,
  });
}

export async function getRebirthChecklists() {
  return Promise.all(rebirthLevels.map(async (level) => {
    const slug = level === 1 ? "new-beginning" : `new-beginning-${level}`;
    const detail = await getQuestDetail(slug).catch(() => null);
    return detail?.objectives.filter((objective) => objective.type === "giveItem" && !objective.optional)
      .map((objective) => ({
        id: objective.objective_id,
        label: { ko: objective.description_ko, en: objective.description_en, ja: objective.description_ja },
        quantity: objective.count ?? 0,
        foundInRaid: objective.found_in_raid === true,
        items: objective.items.flatMap(({ item }) => item ? [item] : []),
      })) ?? [];
  }));
}
