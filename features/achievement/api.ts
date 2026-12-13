import "server-only";
import { apiGet } from "@/lib/api/api-client";
import type { Locale } from "@/i18n/config";

type Localized<K extends string, T> = Record<`${K}_${Locale}`, T>;

export type Achievement = Localized<"name" | "description" | "event", string | null>
  & Localized<"notes" | "rewards", string[] | null> & {
    id: string;
    anchor_slug: string;
    normalized_name: string;
    topic: string | null;
    sort_order: number | null;
    normalized_rarity: string | null;
    normalized_side: string | null;
    hidden: boolean;
    image_link: string | null;
    players_completed_percent: number | null;
    event_quest: string | null;
    event_quest_link: string | null;
    links: (Localized<"label", string | null> & { href: string })[] | null;
  };

export function getAchievements() {
  return apiGet<Achievement[]>("/api/achievement/v3/all", { revalidate: 1800 });
}
