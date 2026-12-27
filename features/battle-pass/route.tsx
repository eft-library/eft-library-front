import { getUserLocale } from "@/i18n/locale";
import { getActiveBattlePass, getBattlePassDetail, getBattlePassSeasons } from "@/features/battle-pass/api";
import { BattlePassPage } from "@/features/battle-pass/components/battle-pass-page";
import type { BattlePassSeason } from "@/types/api/battle-pass";

// Used only while the seasons API is unavailable. New seasons come from the API, so do not add codes here.
async function getFallbackSeasons(active: BattlePassSeason | undefined) {
  const first = active?.code === "kord-breach" ? null : await getBattlePassDetail("kord-breach").catch(() => null);
  return [active, first?.season].filter((item): item is BattlePassSeason => Boolean(item));
}

export async function BattlePassRoute({ searchParams }: { searchParams: Promise<{ season?: string | string[] }> }) {
  const [locale, { season }, active, listed] = await Promise.all([
    getUserLocale(),
    searchParams,
    getActiveBattlePass().catch(() => null),
    getBattlePassSeasons().catch(() => null),
  ]);
  const seasons = Array.isArray(listed) && listed.length
    ? [...listed].sort((a, b) => (b.sort_order ?? 0) - (a.sort_order ?? 0))
    : await getFallbackSeasons(active?.season);
  const requested = seasons.find((item) => item.code === season && item.code !== active?.season.code);
  const selected = requested ? await getBattlePassDetail(requested.code).catch(() => null) : null;
  const data = selected ?? active;

  return <BattlePassPage key={data?.season.code} data={data} seasons={seasons} locale={locale} />;
}
