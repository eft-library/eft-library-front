import type { QuestObjective } from "@/types/api/quest";

export function getObjectiveLiveMapHref(objective: QuestObjective): string | null {
  const point = objective.live_map_point;
  if (!point?.id || !point.map) return null;
  return `/live-map/${point.map}?focus=${encodeURIComponent(`quest:${point.id}`)}`;
}

export const objectiveLocationStyle = "items-center justify-center border border-[#fdba74] bg-white text-[#ea580c] transition-colors duration-150 hover:border-[#f97316] hover:bg-[#f97316] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f97316] dark:border-[#f97316]/50 dark:bg-[#181c21] dark:text-[#fdba74] dark:hover:border-[#f97316] dark:hover:bg-[#f97316] dark:hover:text-white";
