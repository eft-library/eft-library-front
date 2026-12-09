import { Suspense } from "react";
import { getPrestigeLevels } from "@/features/prestige/api";
import { PrestigePage } from "@/features/prestige/prestige-page";
import { getUserLocale } from "@/i18n/locale";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata = createPageMetadata({
  title: "프레스티지",
  description: "조건을 채우고 캐릭터를 처음부터 다시 시작하면, 와이프 뒤에도 남는 보상을 받습니다. 프레스티지 1~6 레벨별 조건과 보상(PVP·PVE)을 한눈에 비교합니다.",
  path: "/prestige",
});

async function PrestigeContent() {
  const [levels, locale] = await Promise.all([
    getPrestigeLevels().catch(() => null),
    getUserLocale(),
  ]);
  return <PrestigePage levels={levels} locale={locale} />;
}

export default function Page() {
  return (
    <Suspense fallback={<div className="mx-auto my-8 h-64 max-w-7xl animate-pulse rounded-xl bg-surface" aria-busy="true" />}>
      <PrestigeContent />
    </Suspense>
  );
}
