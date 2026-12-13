import { Suspense } from "react";
import { getAchievements } from "@/features/achievement/api";
import { AchievementPage } from "@/features/achievement/achievement-page";
import { getUserLocale } from "@/i18n/locale";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata = createPageMetadata({
  title: "타르코프 업적",
  description: "타르코프 업적의 달성 조건과 보상, 달성률을 확인하고 내 업적을 기록하세요.",
  path: "/achievement",
});

async function Content() {
  const [locale, achievements] = await Promise.all([getUserLocale(), getAchievements().catch(() => null)]);
  return <AchievementPage locale={locale} achievements={achievements} />;
}

export default function Page() {
  return <Suspense fallback={<div aria-busy="true" className="mx-auto my-8 h-64 max-w-7xl animate-pulse rounded-xl bg-surface" />}><Content /></Suspense>;
}
