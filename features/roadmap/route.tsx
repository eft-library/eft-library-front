import { getUserLocale } from "@/i18n/locale";
import { getRebirthChecklists, getRoadmap } from "@/features/roadmap/server-api";
import { RoadmapPage } from "@/features/roadmap/components/roadmap-page";

export async function RoadmapRoute() {
  const [locale, roadmap, rebirth] = await Promise.all([getUserLocale(), getRoadmap(), getRebirthChecklists()]);

  return <RoadmapPage roadmap={roadmap} locale={locale} rebirth={rebirth} />;
}
