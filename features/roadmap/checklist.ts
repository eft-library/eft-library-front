import type { QuestDetailItem } from "@/types/api/quest";
import type { Locale } from "@/i18n/config";

export const rebirthLevels = [1, 2, 3, 4, 5, 6] as const;
export type RebirthLevel = (typeof rebirthLevels)[number];

export interface RebirthObjective {
  id: string;
  label: Record<Locale, string>;
  quantity: number;
  foundInRaid: boolean;
  items: QuestDetailItem[];
}

export function filterChecklistSelection(
  selected: string[],
  items: readonly { id: string }[],
) {
  const validIds = new Set(items.map(({ id }) => id));
  return [...new Set(selected.filter((id) => validIds.has(id)))];
}
