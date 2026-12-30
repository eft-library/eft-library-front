"use client";

import { SearchMatch } from "@/components/shared/search-match";
import { ClearFilterButton } from "@/components/shared/clear-filter-button";
import { Fragment, useDeferredValue, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { useListSearchQuery } from "@/hooks/use-list-search-query";
import { MapPin, Search, Skull } from "lucide-react";

import { isListAdPosition } from "@/lib/utils/list-ad-position";
import { HorizontalAdBanner } from "@/components/shared/ad-banner";
import { QuestAffinityBadge } from "@/components/shared/quest-affinity-badge";
import { getObjectiveLiveMapHref, objectiveLocationStyle } from "@/lib/quest/live-map-link";
import { getOptionalObjectiveLabel } from "@/lib/quest/objective";
import { pickLocalizedField } from "@/lib/utils/localized-text";
import type { Locale } from "@/i18n/config";
import type {
  QuestBase,
  QuestListEntry,
  QuestListWithTraderEntry,
  QuestListWithTraderResponse,
  QuestObjective,
  QuestRewardGroup,
} from "@/types/api/quest";

const copyByLocale = {
  ko: {
    findLocation: "위치 찾기",
    title: "퀘스트",
    description: "트레이더별 퀘스트 목록을 V3 기준으로 확인할 수 있습니다.",
    objective: "목표",
    reward: "보상",
    minLevel: "최소 레벨",
    kappa: "Kappa",
    searchPlaceholder: "이름을 최소 2글자 입력하세요",
    noResults: "검색 결과가 없습니다.",
    noEvent: "지금 진행 중인 이벤트가 없습니다.",
    pastEvents: "지난 이벤트 보기",
    traderLabel: "트레이더",
    searchResults: (trader: string, count: string) => `${trader}에서 ${count}건`,
    searchAll: "로드맵에서 전체 상인 검색",
  },
  en: {
    findLocation: "Find location",
    title: "Quest",
    description: "Browse trader quest lists based on the V3 quest data.",
    objective: "Objective",
    reward: "Reward",
    minLevel: "Min level",
    kappa: "Kappa",
    searchPlaceholder: "Enter at least 2 characters",
    noResults: "No matching quests found.",
    noEvent: "No event is running right now.",
    pastEvents: "See past events",
    traderLabel: "Trader",
    searchResults: (trader: string, count: string) => `${count} found for ${trader}`,
    searchAll: "Search all traders in the roadmap",
  },
  ja: {
    findLocation: "位置を探す",
    title: "クエスト",
    description: "トレーダー別のクエスト一覧を V3 データ基準で確認できます。",
    objective: "目標",
    reward: "報酬",
    minLevel: "最低レベル",
    kappa: "Kappa",
    searchPlaceholder: "2文字以上入力してください",
    noResults: "一致するクエストがありません。",
    noEvent: "現在開催中のイベントはありません。",
    pastEvents: "過去のイベントを見る",
    traderLabel: "トレーダー",
    searchResults: (trader: string, count: string) => `${trader}で ${count}件`,
    searchAll: "ロードマップですべてのトレーダーを検索",
  },
} as const;

const fallbackDash = "-";

interface ObjectiveRow {
  href: string | null;
  text: string;
  count: number | null;
  optional: boolean;
  type: string | null;
}

/** 진짜 상인이 아니라 이벤트 퀘스트만 모아 보여 주는 칸. 퀘스트는 원래 상인 목록에도 그대로 있음 */
const EVENT_TRADER_ID = "event";

type QuestListRow = QuestListWithTraderEntry | QuestListEntry;

const emptyRewards: QuestRewardGroup = {
  skill_level_reward: [],
  trader_standing: [],
  offer_unlock: [],
  items: [],
  craft_unlock: [],
  customizations: [],
};

function getLocalizedValue(
  value: Record<string, unknown>,
  locale: Locale,
  prefix: string,
  fallback: string,
) {
  return String(pickLocalizedField(value, locale, prefix) ?? fallback);
}

function hasHydratedQuest(entry: QuestListRow): entry is QuestListWithTraderEntry {
  return "quest" in entry;
}

function getQuestFromEntry(entry: QuestListRow): QuestBase | QuestListEntry {
  if (hasHydratedQuest(entry)) {
    return entry.quest;
  }

  return entry;
}

function getObjectivesFromEntry(entry: QuestListRow) {
  if (hasHydratedQuest(entry)) {
    return entry.objectives;
  }

  return [];
}

function getRewardsFromEntry(entry: QuestListRow) {
  if (hasHydratedQuest(entry)) {
    return entry.finish_rewards;
  }

  return emptyRewards;
}

function getExperienceFromEntry(entry: QuestListRow) {
  if (hasHydratedQuest(entry)) {
    return entry.quest.experience;
  }

  return null;
}

function getObjectiveRows(objectives: QuestObjective[], locale: Locale): ObjectiveRow[] {
  if (objectives.length === 0) {
    return [{ text: fallbackDash, href: null, count: null, optional: false, type: null }];
  }

  return objectives.map((objective) => {
    const description = getLocalizedValue(
      objective as unknown as Record<string, unknown>,
      locale,
      "description",
      objective.description_en,
    );

    if (!objective.count || objective.count <= 1) {
      return {
        text: description,
        href: getObjectiveLiveMapHref(objective),
        count: null,
        optional: objective.optional,
        type: objective.type,
      };
    }

    return {
      text: description,
      href: getObjectiveLiveMapHref(objective),
      count: objective.count,
      optional: objective.optional,
      type: objective.type,
    };
  });
}

function getRewardRows(
  rewards: QuestRewardGroup,
  experience: number | null,
  locale: Locale,
) {
  const experienceRewards = experience && experience > 0
    ? [`${experience.toLocaleString()} EXP`]
    : [];
  const itemRewards = rewards.items.map((reward) => {
    const name = getLocalizedValue(
      reward.item as unknown as Record<string, unknown>,
      locale,
      "name",
      reward.item.name_en,
    );

    return `${name} x${reward.quantity.toLocaleString()}`;
  });
  const standingRewards = rewards.trader_standing.map((reward) => {
    const traderName = getLocalizedValue(
      reward.trader as unknown as Record<string, unknown>,
      locale,
      "name",
      reward.trader.name_en,
    );

    return `${traderName} ${reward.standing > 0 ? "+" : ""}${reward.standing}`;
  });
  const offerRewards = rewards.offer_unlock.map((reward) => {
    const itemName = reward.item
      ? getLocalizedValue(
          reward.item as unknown as Record<string, unknown>,
          locale,
          "name",
          reward.item.name_en,
        )
      : reward.offer_id;

    return `${itemName} LL${reward.level}`;
  });
  const craftRewards = rewards.craft_unlock.map((reward) => {
    const itemName = reward.reward_item
      ? getLocalizedValue(
          reward.reward_item as unknown as Record<string, unknown>,
          locale,
          "name",
          reward.reward_item.name_en,
        )
      : reward.craft_id;

    return `${itemName} Lv.${reward.station_level}`;
  });
  const skillRewards = rewards.skill_level_reward.map((reward) => {
    const skillName = getLocalizedValue(
      reward as unknown as Record<string, unknown>,
      locale,
      "name",
      reward.name_en,
    );

    return `${skillName} +${reward.skill_level}`;
  });
  const customizationRewards = rewards.customizations.map((customization) => {
    const name = getLocalizedValue(
      customization as unknown as Record<string, unknown>,
      locale,
      "name",
      customization.name_en ?? customization.id,
    );
    const typeName = getLocalizedValue(
      customization as unknown as Record<string, unknown>,
      locale,
      "customization_type_name",
      customization.customization_type_name_en ?? customization.customization_type ?? "",
    );

    return typeName ? `${name} · ${typeName}` : name;
  });
  const rows = [
    ...experienceRewards,
    ...itemRewards,
    ...standingRewards,
    ...offerRewards,
    ...craftRewards,
    ...skillRewards,
    ...customizationRewards,
  ];

  return rows.length > 0 ? rows : [fallbackDash];
}

function matchesQuest(
  entry: QuestListRow,
  keyword: string,
  locale: Locale,
) {
  const quest = getQuestFromEntry(entry);
  const questName = getLocalizedValue(
    quest as unknown as Record<string, unknown>,
    locale,
    "name",
    quest.name_en,
  ).toLowerCase();
  const objectiveText = getObjectivesFromEntry(entry)
    .map((objective) =>
      getLocalizedValue(
        objective as unknown as Record<string, unknown>,
        locale,
        "description",
        objective.description_en,
      ),
    )
    .join(" ")
    .toLowerCase();

  return (
    questName.includes(keyword) ||
    quest.name_en.toLowerCase().includes(keyword) ||
    quest.normalized_name.toLowerCase().includes(keyword) ||
    objectiveText.includes(keyword)
  );
}

/** 이벤트 칸에서 우호도 배지 자리에 넣는 진짜 상인. 누르면 그 상인의 퀘스트 목록으로 */
function QuestTraderBadge({ trader, locale }: { trader: NonNullable<QuestListWithTraderEntry["trader"]>; locale: Locale }) {
  const name = getLocalizedValue(trader as unknown as Record<string, unknown>, locale, "name", trader.name_en);

  return (
    <Link
      href={`/quest/${trader.normalized_name}`}
      className="relative z-10 inline-flex shrink-0 items-center gap-1.5 rounded-md border border-gray-300 bg-gray-50 py-1 pl-1 pr-2 text-[11px] font-bold text-gray-700 shadow-sm transition hover:border-orange-300 hover:text-orange-600 focus-visible:outline-2 focus-visible:outline-orange-500 dark:border-gray-600 dark:bg-[#20242b] dark:text-gray-200 dark:hover:border-orange-500 dark:hover:text-orange-300"
    >
      <Image src={trader.image} alt="" width={20} height={20} className="size-5 rounded-sm object-cover" />
      {name}
    </Link>
  );
}

export function QuestListPage({
  traderId,
  data,
  locale,
}: {
  traderId: string;
  data: QuestListWithTraderResponse;
  locale: Locale;
}) {
  const copy = copyByLocale[locale];
  const [query, setQuery] = useListSearchQuery();
  const deferredQuery = useDeferredValue(query);
  const activeQuery = deferredQuery.trim().length >= 2 ? deferredQuery.trim() : "";
  const selectedTrader = data.trader_list.find((trader) => trader.normalized_name === traderId);
  const isEventOver = traderId === EVENT_TRADER_ID && data.quest_list.length === 0;
  const searchScope = selectedTrader ? selectedTrader[`name_${locale}`] || selectedTrader.name_en : traderId;

  const filteredQuests = useMemo(() => {
    const keyword = deferredQuery.trim().toLowerCase();

    if (keyword.length < 2) {
      return data.quest_list;
    }

    return (data.quest_list as QuestListRow[]).filter((entry) =>
      matchesQuest(entry, keyword, locale),
    );
  }, [data.quest_list, deferredQuery, locale]);

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900 dark:bg-[#111418] dark:text-white">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
        <section className="flex flex-col items-center gap-3 pt-4 text-center">
          <h1 className="text-3xl font-black sm:text-4xl">{copy.title}</h1>
          <HorizontalAdBanner className="mt-3!" />
        </section>

        <section aria-label={copy.traderLabel}>
          <div className="grid grid-cols-3 gap-3 sm:gap-4 lg:grid-cols-5 xl:grid-cols-6">
            {data.trader_list.map((trader) => {
              const traderName = getLocalizedValue(
                trader as unknown as Record<string, unknown>,
                locale,
                "name",
                trader.name_en,
              );

              return (
                <Link
                  key={trader.id}
                  href={{ pathname: `/quest/${trader.normalized_name}`, query: query ? { q: query } : undefined }}
                  className={`group flex min-h-32 flex-col items-center justify-center gap-3 rounded-lg border p-3 text-center shadow-sm transition sm:min-h-40 sm:gap-4 sm:p-4 ${
                    trader.normalized_name === traderId
                      ? "border-orange-300 bg-orange-50 text-orange-600 dark:border-orange-400/50 dark:bg-orange-400/10 dark:text-orange-300"
                      : "border-gray-200 bg-white text-gray-700 hover:border-orange-300 hover:text-orange-500 dark:border-[#2a3038] dark:bg-[#181c21] dark:text-gray-300 dark:hover:border-orange-500 dark:hover:text-orange-300"
                  }`}
                >
                  <div className="relative h-16 w-16 overflow-hidden rounded-lg bg-gray-100 dark:bg-[#20242b] sm:h-20 sm:w-20">
                    <Image
                      src={trader.image}
                      alt={traderName}
                      fill
                      sizes="80px"
                      className="object-cover transition group-hover:scale-105"
                    />
                  </div>
                  <span className="text-xs font-bold sm:text-sm">{traderName}</span>
                </Link>
              );
            })}
          </div>
        </section>

        {isEventOver ? (
          <section className="rounded-lg border border-gray-200 bg-white px-6 py-12 text-center shadow-sm dark:border-[#2a3038] dark:bg-[#181c21]">
            <p className="font-bold">{copy.noEvent}</p>
            <Link href="/event" className="mt-3 inline-block rounded-sm text-sm font-semibold text-orange-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 dark:text-orange-300">
              {copy.pastEvents}
            </Link>
          </section>
        ) : <>
        <section className="mx-auto w-full max-w-xl">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label={copy.searchPlaceholder}
              placeholder={copy.searchPlaceholder}
              className="h-10 w-full rounded-md border border-gray-300 bg-white pl-10 pr-3 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-orange-300 dark:border-[#2f3742] dark:bg-[#181c21] dark:text-gray-100 dark:placeholder:text-gray-500 dark:focus:border-orange-500"
            />
          </label>
          {deferredQuery.trim().length >= 2 ? (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
              <p role="status" className="text-gray-600 dark:text-gray-300">
                {copy.searchResults(searchScope, filteredQuests.length.toLocaleString(locale))}
              </p>
              <Link href={{ pathname: "/roadmap", query: { q: query.trim() } }}
                className="rounded-sm font-semibold text-orange-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 dark:text-orange-300">
                {copy.searchAll}
              </Link>
            </div>
          ) : null}
        </section>

        <section className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm dark:border-[#2a3038] dark:bg-[#181c21]">
          <div className="hidden grid-cols-[minmax(180px,0.7fr)_minmax(300px,1.45fr)_minmax(300px,1.45fr)_80px] gap-5 border-b border-gray-100 bg-gray-50 px-5 py-4 text-sm font-black text-orange-500 dark:border-[#2a3038] dark:bg-[#20242b] dark:text-orange-300 md:grid">
            <div className="text-center">{copy.title}</div>
            <div className="text-center">{copy.objective}</div>
            <div className="text-center">{copy.reward}</div>
            <div className="text-center">{copy.kappa}</div>
          </div>

          {filteredQuests.length > 0 ? (
            filteredQuests.map((entry, index) => {
              const quest = getQuestFromEntry(entry);
              const questName = getLocalizedValue(
                quest as unknown as Record<string, unknown>,
                locale,
                "name",
                quest.name_en,
              );
              const objectiveRows = getObjectiveRows(
                getObjectivesFromEntry(entry),
                locale,
              );
              const keyword = activeQuery.toLowerCase();
              const alternateName = keyword && ![questName, ...objectiveRows.map(({ text }) => text)]
                .some((text) => text.toLowerCase().includes(keyword))
                ? [quest.name_en, quest.normalized_name].find((name) => name.toLowerCase().includes(keyword))
                : undefined;
              const rewardRows = getRewardRows(
                getRewardsFromEntry(entry),
                getExperienceFromEntry(entry),
                locale,
              );

              return (
                <Fragment key={quest.id}>
                {!activeQuery && isListAdPosition(index, filteredQuests.length, 15) && (
                  <HorizontalAdBanner placement="content" className="my-8!" />
                )}
                <div
                  className="group relative grid gap-2 border-b border-gray-100 px-4 py-3 md:gap-3 md:px-5 md:py-4 transition last:border-b-0 hover:bg-orange-50/40 dark:border-[#2a3038] dark:hover:bg-[#20242b] md:grid-cols-[minmax(180px,0.7fr)_minmax(300px,1.45fr)_minmax(300px,1.45fr)_80px] md:items-center md:gap-5"
                >
                  <Link href={`/quest/detail/${quest.normalized_name}`} target="_blank" rel="noopener noreferrer"
                    aria-label={questName} className="absolute inset-0 z-0 rounded-[inherit] focus-visible:outline-2 focus-visible:outline-orange-500" />
                  <div className="min-w-0 md:flex md:flex-col md:items-center md:text-center">
                    <h2 className="text-base font-bold text-gray-900 transition group-hover:text-orange-500 dark:text-gray-100 dark:group-hover:text-orange-300">
                      <SearchMatch text={questName} query={activeQuery} />
                    </h2>
                    {alternateName ? (
                      <p className="mt-1 break-words text-xs text-gray-600 dark:text-gray-300" lang="en">
                        <SearchMatch text={alternateName} query={activeQuery} />
                      </p>
                    ) : null}
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 md:mt-1.5 md:block md:space-y-2">
                      <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                        {copy.minLevel}: {quest.min_player_level ?? "-"}
                      </p>
                      <div className="md:flex md:justify-center">
                        {traderId === EVENT_TRADER_ID && hasHydratedQuest(entry) && entry.trader ? (
                          <QuestTraderBadge trader={entry.trader} locale={locale} />
                        ) : (
                          <QuestAffinityBadge affinityType={quest.affinity_type} locale={locale} />
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="min-w-0 text-sm leading-6 text-gray-600 dark:text-gray-300">
                    <span className="font-semibold text-gray-800 dark:text-gray-200 md:hidden">
                      {copy.objective}:{" "}
                    </span>
                    <ul className="space-y-1">
                      {objectiveRows.map((objective, index) => (
                        <li key={`${quest.id}-objective-${index}`} className="break-words">
                          {objective.optional ? (
                            <span className="mr-1 inline-flex rounded-md border border-teal-200 bg-teal-50 px-2 py-1 text-xs font-bold leading-none text-teal-700 dark:border-teal-400/30 dark:bg-teal-400/10 dark:text-teal-200">
                              {getOptionalObjectiveLabel(locale)}
                            </span>
                          ) : null}
                          <span><SearchMatch text={objective.text} query={activeQuery} /></span>
                          {objective.type === "shoot" ? (
                            <Skull
                              aria-hidden="true"
                              className="mx-1 inline h-3.5 w-3.5 align-[-2px] text-red-500 dark:text-red-400"
                            />
                          ) : objective.count ? (
                            " "
                          ) : null}
                          {objective.count ? (
                            <span className="font-medium">
                              x{objective.count.toLocaleString()}
                            </span>
                          ) : null}
                          {objective.href && <a href={objective.href} target="_blank" rel="noopener noreferrer"
                            title={copy.findLocation} aria-label={copy.findLocation}
                            className={`${objectiveLocationStyle} relative z-10 ml-[6px] inline-flex size-[22px] rounded-[6px] align-[1px] max-md:ml-[8px] max-md:size-[28px] max-md:align-[-6px]`}>
                            <MapPin aria-hidden="true" strokeWidth={2.2} className="size-[13px] max-md:size-[15px]" />
                          </a>}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="min-w-0 text-sm leading-6 text-gray-600 dark:text-gray-300">
                    <span className="font-semibold text-gray-800 dark:text-gray-200 md:hidden">
                      {copy.reward}:{" "}
                    </span>
                    <ul className="max-md:inline md:space-y-1">
                      {rewardRows.map((reward, index) => (
                        <li key={`${quest.id}-reward-${index}`} className="break-words max-md:inline max-md:not-last:after:content-['_·_']">
                          {reward}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="md:text-right">
                    {quest.kappa_required ? (
                      <span className="inline-flex rounded-full bg-orange-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">
                        {copy.kappa}
                      </span>
                    ) : (
                      <span className="text-sm text-gray-400 dark:text-gray-600 max-md:hidden">
                        -
                      </span>
                    )}
                  </div>
                </div>
                </Fragment>
              );
            })
          ) : (
            <div className="px-6 py-12 text-center text-sm text-gray-500 dark:text-gray-400">
              <p>{copy.noResults}</p>
              {data.quest_list.length > 0 && deferredQuery.trim().length >= 2 ? (
                <div className="mt-3">
                  <ClearFilterButton locale={locale} value={deferredQuery.trim()} onClear={() => setQuery("")} />
                </div>
              ) : null}
            </div>
          )}
        </section>
        </>}
      </div>
    </main>
  );
}
