"use client";

import Image from "next/image";
import { getStationSVG } from "@/assets/hideout/hideoutSvg";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CopyTextButton } from "@/components/shared/copy-text-button";
import { Children, useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  ExternalLink,
  MapPin,
  Palette,
  Skull,
  Star,
} from "lucide-react";

import { HorizontalAdBanner, MAX_HORIZONTAL_ADS_LONG_GUIDE } from "@/components/shared/ad-banner";
import { QuestAffinityBadge } from "@/components/shared/quest-affinity-badge";
import { splitGuideHtml } from "@/lib/utils/split-guide-html";
import { ZoomableRichHtml } from "@/components/shared/zoomable-rich-html";
import { useTransientNotice } from "@/hooks/use-transient-notice";
import { cn } from "@/lib/utils/class-name";
import { getObjectiveLiveMapHref, objectiveLocationStyle } from "@/lib/quest/live-map-link";
import { getOptionalObjectiveLabel } from "@/lib/quest/objective";
import { pickLocalizedField } from "@/lib/utils/localized-text";
import type { Locale } from "@/i18n/config";
import type {
  QuestCustomization,
  QuestCustomizationItem,
  QuestDetailItem,
  QuestDetailResponse,
  QuestObjective,
  QuestRelatedEntry,
  QuestRewardCraftUnlock,
  QuestRewardItem,
  QuestRewardOfferUnlock,
  QuestRewardSkill,
  QuestRewardStanding,
} from "@/types/api/quest";

const COLLAPSED_ITEM_COUNT = 20;
const DELIVERY_CHOICE_LIMIT = 10;

// The V3 response currently has no localized names for this flooring reward.
const customizationFallbackNames: Readonly<Partial<Record<string, string>>> = {
  "675466ea8b3797a0e8038bd2": "Parquet",
};

const copyByLocale = {
  ko: {
    findLocation: "위치 찾기",
    objectives: "목표",
    requirements: "이전",
    nextQuests: "다음",
    noRequirements: "이전 퀘스트 없음",
    noNextQuests: "다음 퀘스트 없음",
    rewards: "보상",
    startRewards: "시작 보상",
    finishRewards: "완료 보상",
    failureRewards: "실패 보상",
    customizations: "커스터마이징",
    unnamedReward: "이름 미등록",
    relatedItems: "연결 아이템",
    trader: "트레이더",
    minLevel: "LV.",
    experience: "경험치",
    guide: "가이드",
    items: "아이템",
    keys: "필요 열쇠",
    maps: "맵",
    standing: "호감도",
    offers: "구매 잠금 해제",
    crafts: "제작 해금",
    skill: "스킬",
    wiki: "위키",
    kappa: "Kappa",
    foundInRaid: "인레이드",
    empty: "-",
    showMore: "더보기",
    showLess: "접기",
  },
  en: {
    findLocation: "Find location",
    objectives: "Objectives",
    requirements: "Previous",
    nextQuests: "Next",
    noRequirements: "No previous quests",
    noNextQuests: "No next quests",
    rewards: "Rewards",
    startRewards: "Start rewards",
    finishRewards: "Completion rewards",
    failureRewards: "Failure rewards",
    customizations: "Customizations",
    unnamedReward: "Name unavailable",
    relatedItems: "Related items",
    trader: "Trader",
    minLevel: "LV.",
    experience: "Experience",
    guide: "Guide",
    items: "Items",
    keys: "Required keys",
    maps: "Maps",
    standing: "Standing",
    offers: "Unlocked offers",
    crafts: "Craft unlocks",
    skill: "Skill",
    wiki: "Wiki",
    kappa: "Kappa",
    foundInRaid: "Found in raid",
    empty: "-",
    showMore: "Show more",
    showLess: "Show less",
  },
  ja: {
    findLocation: "位置を探す",
    objectives: "目標",
    requirements: "前",
    nextQuests: "次",
    noRequirements: "前提クエストなし",
    noNextQuests: "後続クエストなし",
    rewards: "報酬",
    startRewards: "開始報酬",
    finishRewards: "完了報酬",
    failureRewards: "失敗報酬",
    customizations: "カスタマイズ",
    unnamedReward: "名称未登録",
    relatedItems: "関連アイテム",
    trader: "トレーダー",
    minLevel: "LV.",
    experience: "経験値",
    guide: "ガイド",
    items: "アイテム",
    keys: "必要キー",
    maps: "マップ",
    standing: "好感度",
    offers: "解放オファー",
    crafts: "クラフト解放",
    skill: "スキル",
    wiki: "Wiki",
    kappa: "Kappa",
    foundInRaid: "レイド内発見",
    empty: "-",
    showMore: "もっと見る",
    showLess: "閉じる",
  },
} as const;

function getLocalizedValue(
  value: Record<string, unknown>,
  locale: Locale,
  prefix: string,
  fallback: string,
) {
  return String(pickLocalizedField(value, locale, prefix) ?? fallback);
}

function formatSignedNumber(value: number) {
  return `${value < 0 ? "−" : "+"}${Math.abs(value).toLocaleString()}`;
}

const deliveryCopy = {
  ko: {
    title: "납품 아이템 요약",
    copy: "납품 목록 복사",
    copied: "납품 목록을 복사했습니다.",
    copyFailed: "클립보드에 복사하지 못했습니다.",
    anyOf: (items: string) => `${items} 중 선택`,
    quantity: (count: string) => `${count}개`,
    choices: "아래 아이템 중에서 납품",
    foundInRaid: "인레이드 필수",
  },
  en: {
    title: "Items to hand over",
    copy: "Copy handover list",
    copied: "Handover list copied.",
    copyFailed: "Could not copy to the clipboard.",
    anyOf: (items: string) => `Choose from: ${items}`,
    quantity: (count: string) => `×${count}`,
    choices: "Hand over any of the items below",
    foundInRaid: "Found in raid required",
  },
  ja: {
    title: "納品アイテム一覧",
    copy: "納品リストをコピー",
    copied: "納品リストをコピーしました。",
    copyFailed: "クリップボードにコピーできませんでした。",
    anyOf: (items: string) => `${items}から選択`,
    quantity: (count: string) => `×${count}`,
    choices: "以下から選んで納品",
    foundInRaid: "レイド内入手必須",
  },
};

export function QuestDetailPage({
  data,
  locale,
}: {
  data: QuestDetailResponse;
  locale: Locale;
}) {
  const copy = copyByLocale[locale];
  const delivery = deliveryCopy[locale];
  const deliveries = data.objectives.filter((objective) =>
    objective.type === "giveItem" && objective.items.length > 0,
  );
  const questName = getLocalizedValue(
    data.quest as unknown as Record<string, unknown>,
    locale,
    "name",
    data.quest.name_en,
  );
  const sharedObjective = useSearchParams().get("objective");
  const sharedObjectiveIndex = data.objectives.findIndex(({ objective_id }) => objective_id === sharedObjective);
  useEffect(() => {
    if (sharedObjectiveIndex < 0) return;
    const target = Array.from(document.querySelectorAll<HTMLElement>("[id^=objective-]")).find((element) => element.id === `objective-${sharedObjective}` && element.getClientRects().length > 0);
    target?.scrollIntoView({ block: "start" });
  }, [sharedObjective, sharedObjectiveIndex]);

  const copyNotice = useTransientNotice();

  async function copyDeliveryList() {
    const lines = deliveries.map((objective) => {
      const names = objective.items.map(({ item }) =>
        getLocalizedValue(item as unknown as Record<string, unknown>, locale, "name", item.name_en),
      );
      const items = names.length > 1 ? delivery.anyOf(names.join(" / ")) : names[0];
      const details = [
        objective.count != null ? delivery.quantity(objective.count.toLocaleString(locale)) : null,
        objective.found_in_raid ? delivery.foundInRaid : null,
        objective.optional ? getOptionalObjectiveLabel(locale) : null,
      ];
      return [items, ...details].filter(Boolean).join(" · ");
    });
    try {
      await navigator.clipboard.writeText([questName, ...lines].join("\n"));
      copyNotice.showNotice(delivery.copied);
    } catch {
      copyNotice.showNotice(delivery.copyFailed);
    }
  }

  const traderName = data.trader
    ? getLocalizedValue(
        data.trader as unknown as Record<string, unknown>,
        locale,
        "name",
        data.trader.name_en,
      )
    : copy.empty;
  const guideHtml = getLocalizedValue(
    data.quest as unknown as Record<string, unknown>,
    locale,
    "guide",
    "",
  );

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900 dark:bg-[#111418] dark:text-white">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
        <section className="flex flex-col items-center gap-5 pt-4 text-center">
          {data.trader?.image ? (
            <div className="relative h-28 w-28 overflow-hidden rounded-2xl border border-orange-300 bg-gray-100 shadow-sm shadow-orange-200/40 dark:border-lime-500/50 dark:bg-[#181c21] dark:shadow-lime-500/20">
              <Image
                src={data.trader.image}
                alt={traderName}
                fill
                sizes="112px"
                className="object-cover"
                priority
              />
            </div>
          ) : null}
          <div>
            <p className="text-sm font-semibold text-gray-500 dark:text-gray-400">
              {traderName}
            </p>
            <h1 className="mt-2 text-3xl font-black sm:text-4xl">{questName}</h1>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <QuestAffinityBadge affinityType={data.quest.affinity_type} locale={locale} />
            <span className="rounded-lg border border-orange-300 bg-orange-50 px-3 py-1.5 text-xs font-bold text-orange-600 dark:border-yellow-400/60 dark:bg-yellow-400/10 dark:text-yellow-300">
              {copy.minLevel} {data.quest.min_player_level ?? copy.empty}
            </span>
            {data.quest.kappa_required ? (
              <span className="inline-flex items-center gap-2 rounded-lg bg-lime-500 px-3 py-1.5 text-xs font-black text-gray-950">
                {copy.kappa}
                <Check className="h-3.5 w-3.5" />
              </span>
            ) : null}
            {data.quest.wiki_url ? (
              <a
                href={data.quest.wiki_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-gray-700 transition hover:border-orange-300 hover:text-orange-500 dark:border-[#2a3038] dark:bg-[#181c21] dark:text-gray-300 dark:hover:border-orange-500 dark:hover:text-orange-300"
              >
                {copy.wiki}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : null}
          </div>
        </section>

        <section className="grid gap-2 md:grid-cols-2 md:items-start">
          <QuestRelationSection
            title={copy.requirements}
            emptyLabel={copy.noRequirements}
            items={data.require_quests}
            locale={locale}
          />
          <QuestRelationSection
            title={copy.nextQuests}
            emptyLabel={copy.noNextQuests}
            items={data.next_quests}
            locale={locale}
          />
        </section>

        <HorizontalAdBanner />

        <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm dark:border-[#2a3038] dark:bg-[#181c21] md:p-6">
          <SectionTitle>{copy.objectives}</SectionTitle>
          {deliveries.length > 0 ? (
            <p role="status" className={copyNotice.notice ? "mt-2 text-sm text-gray-600 dark:text-gray-300" : "sr-only"}>
              {copyNotice.notice}
            </p>
          ) : null}
          {deliveries.length > 0 ? (
            <details className="mt-5 rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-[#39414d] dark:bg-[#20242b] sm:p-4">
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 rounded-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500 [&::-webkit-details-marker]:hidden">
                <span className="inline-flex items-center gap-2"><ChevronRight aria-hidden="true" className="size-4 transition-transform [details[open]_&]:rotate-90" />{delivery.title}</span>
              <button
                type="button"
                onClick={(event) => { event.preventDefault(); event.stopPropagation(); void copyDeliveryList(); }}
                className="inline-flex min-h-10 items-center gap-2 rounded-md border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 hover:border-orange-500 hover:text-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500 dark:border-slate-600 dark:text-gray-200 dark:hover:text-orange-200"
              >
                <Copy className="size-4" aria-hidden="true" />
                {delivery.copy}
              </button>
              </summary>
              <ul className="mt-3 grid gap-3 lg:grid-cols-2">
                {deliveries.map((objective) => (
                  <li key={objective.objective_id} className={cn("min-w-0 space-y-2", objective.items.length > 1 && "lg:col-span-2")}>
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-gray-700 dark:text-gray-200">
                      {objective.items.length > 1 ? <span>{delivery.choices}</span> : null}
                      {objective.count !== null ? <span>{delivery.quantity(objective.count.toLocaleString(locale))}</span> : null}
                      {objective.found_in_raid ? <span className="text-orange-700 dark:text-orange-300">{delivery.foundInRaid}</span> : null}
                      {objective.optional ? <span>{getOptionalObjectiveLabel(locale)}</span> : null}
                    </p>
                    <ExpandableList items={objective.items} limit={DELIVERY_CHOICE_LIMIT} className={objective.items.length > 1 ? "grid gap-3 lg:grid-cols-2" : "grid gap-3"} copy={copy}
                      getKey={({item,item_type}) => `${item_type}:${item.id}`} renderItem={({item}) => <ItemCard item={item} locale={locale} />} />
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
          <ExpandableList
            key={sharedObjective ?? ""}
            initiallyExpanded={sharedObjectiveIndex >= COLLAPSED_ITEM_COUNT}
            items={data.objectives}
            className="mt-5 space-y-2"
            copy={copy}
            getKey={(objective) => objective.objective_id}
            renderItem={(objective) => (
              <ObjectiveCard objective={objective} locale={locale} copy={copy} />
            )}
          />
        </section>

        <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm dark:border-[#2a3038] dark:bg-[#181c21]">
          <SectionTitle>{copy.rewards}</SectionTitle>
          {data.start_rewards.customizations.length > 0 ? (
            <RewardPhase title={copy.startRewards} className="mt-5">
              <CustomizationSection
                title={copy.customizations}
                items={data.start_rewards.customizations}
                locale={locale}
                relatedItemsLabel={copy.relatedItems}
              />
            </RewardPhase>
          ) : null}
          <RewardPhase title={data.start_rewards.customizations.length ? copy.finishRewards : undefined} className="mt-5">
            <div className="min-w-0">
              <div className="flex flex-wrap gap-2">
                {data.quest.experience !== null && data.quest.experience !== undefined ? (
                  <ExperienceReward
                    title={copy.experience}
                    value={data.quest.experience}
                    locale={locale}
                  />
                ) : null}
                {data.finish_rewards.trader_standing.length > 0 ? (
                  <StandingSection
                    title={copy.standing}
                    items={data.finish_rewards.trader_standing}
                    locale={locale}
                  />
                ) : null}
                {data.finish_rewards.skill_level_reward.length > 0 ? (
                  <SkillSection
                    title={copy.skill}
                    items={data.finish_rewards.skill_level_reward}
                    locale={locale}
                  />
                ) : null}
              </div>
              <div className="min-w-0">
                {data.finish_rewards.items.length > 0 ? (
                  <RewardItemSection
                    title={copy.items}
                    rewards={data.finish_rewards.items}
                    locale={locale}
                  />
                ) : null}
                {data.finish_rewards.offer_unlock.length > 0 ? (
                  <OfferSection
                    title={copy.offers}
                    items={data.finish_rewards.offer_unlock}
                    locale={locale}
                  />
                ) : null}
                {data.finish_rewards.craft_unlock.length > 0 ? (
                  <CraftSection
                    title={copy.crafts}
                    items={data.finish_rewards.craft_unlock}
                    locale={locale}
                  />
                ) : null}
                {data.finish_rewards.customizations.length > 0 ? (
                  <CustomizationSection
                    title={copy.customizations}
                    items={data.finish_rewards.customizations}
                    locale={locale}
                    relatedItemsLabel={copy.relatedItems}
                  />
                ) : null}
              </div>
            </div>
          </RewardPhase>
          {data.failure_rewards.customizations.length > 0 ? (
            <RewardPhase title={copy.failureRewards} className="mt-5">
              <CustomizationSection
                title={copy.customizations}
                items={data.failure_rewards.customizations}
                locale={locale}
                relatedItemsLabel={copy.relatedItems}
              />
            </RewardPhase>
          ) : null}
        </section>

        <HorizontalAdBanner />

        {guideHtml ? (
          <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm dark:border-[#2a3038] dark:bg-[#181c21]">
            <SectionTitle>{copy.guide}</SectionTitle>
            <ZoomableRichHtml
              html={splitGuideHtml(guideHtml)}
              separator={<HorizontalAdBanner placement="content" maxPerPage={MAX_HORIZONTAL_ADS_LONG_GUIDE} />}
              imageAlt={questName}
              className="mt-5"
            />
          </section>
        ) : null}
      </div>


    </main>
  );
}

function ExpandableList<T>({
  items,
  className,
  copy,
  getKey,
  renderItem,
  initiallyExpanded = false,
  limit = COLLAPSED_ITEM_COUNT,
}: {
  items: T[];
  className: string;
  copy: (typeof copyByLocale)[Locale];
  getKey: (item: T, index: number) => string | number;
  renderItem: (item: T, index: number) => ReactNode;
  initiallyExpanded?: boolean;
  limit?: number;
}) {
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const shouldCollapse = items.length > limit;
  const visibleItems =
    expanded || !shouldCollapse ? items : items.slice(0, limit);
  const hiddenCount = Math.max(items.length - limit, 0);

  return (
    <div className={className}>
      {visibleItems.map((item, index) => (
        <div key={getKey(item, index)}>{renderItem(item, index)}</div>
      ))}
      {shouldCollapse ? (
        <ShowMoreButton
          expanded={expanded}
          hiddenCount={hiddenCount}
          copy={copy}
          onClick={() => setExpanded((value) => !value)}
        />
      ) : null}
    </div>
  );
}

function ExpandableChildren({
  children,
  copy,
  className = "mt-3 grid min-w-0 gap-2",
}: {
  children: ReactNode;
  copy: (typeof copyByLocale)[Locale];
  className?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const childrenArray = Children.toArray(children);
  const shouldCollapse = childrenArray.length > COLLAPSED_ITEM_COUNT;
  const visibleChildren =
    expanded || !shouldCollapse
      ? childrenArray
      : childrenArray.slice(0, COLLAPSED_ITEM_COUNT);
  const hiddenCount = Math.max(childrenArray.length - COLLAPSED_ITEM_COUNT, 0);

  return (
    <div className={className}>
      {visibleChildren}
      {shouldCollapse ? (
        <ShowMoreButton
          expanded={expanded}
          hiddenCount={hiddenCount}
          copy={copy}
          onClick={() => setExpanded((value) => !value)}
        />
      ) : null}
    </div>
  );
}

function ShowMoreButton({
  expanded,
  hiddenCount,
  copy,
  onClick,
}: {
  expanded: boolean;
  hiddenCount: number;
  copy: (typeof copyByLocale)[Locale];
  onClick: () => void;
}) {
  const Icon = expanded ? ChevronUp : ChevronDown;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={expanded}
      className="col-span-full inline-flex h-10 w-full items-center justify-center gap-2 rounded-md border border-gray-200 bg-white px-3 text-sm font-bold text-gray-700 transition hover:border-orange-300 hover:bg-orange-50 hover:text-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:ring-offset-2 dark:border-[#2a3038] dark:bg-[#181c21] dark:text-gray-200 dark:hover:border-orange-500 dark:hover:bg-orange-500/10 dark:hover:text-orange-300 dark:focus:ring-orange-500 dark:focus:ring-offset-[#181c21]"
    >
      {expanded ? copy.showLess : `${copy.showMore} (${hiddenCount})`}
      <Icon className="h-4 w-4" />
    </button>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <h2 className="border-b border-gray-200 pb-4 text-xl font-black dark:border-[#2a3038]">
      {children}
    </h2>
  );
}

function ObjectiveCard({
  objective,
  locale,
  copy,
}: {
  objective: QuestObjective;
  locale: Locale;
  copy: (typeof copyByLocale)[Locale];
}) {
  const description = getLocalizedValue(
    objective as unknown as Record<string, unknown>,
    locale,
    "description",
    objective.description_en,
  );

  const href = getObjectiveLiveMapHref(objective);
  const locationButton = (className: string) =>
    href && (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          objectiveLocationStyle,
          "gap-[6px] rounded-[8px] font-bold whitespace-nowrap",
          className,
        )}
      >
        <MapPin aria-hidden="true" strokeWidth={2.2} className="size-[16px]" />
        {copy.findLocation}
      </a>
    );
  return (
    <article
      id={`objective-${objective.objective_id}`}
      className="group scroll-mt-20 rounded-[10px] bg-[#f4f5f7] px-3 py-3.5 md:p-4 dark:bg-[#1e2229]"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center text-yellow-400">
          <Star className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-x-[12px] gap-y-[8px]">
            <p className="min-w-0 flex-[1_1_260px] text-[15px] font-medium leading-6 text-gray-900 dark:text-gray-100">
              {objective.optional ? (
                <span className="mr-1 inline-flex rounded-md border border-teal-200 bg-teal-50 px-2 py-1 text-xs font-bold leading-none text-teal-700 align-[1px] dark:border-teal-400/30 dark:bg-teal-400/10 dark:text-teal-200">
                  {getOptionalObjectiveLabel(locale)}
                </span>
              ) : null}
              {description}
              {objective.type === "shoot" ? (
                <Skull
                  aria-hidden="true"
                  className="mx-1 inline h-4 w-4 align-[-2px] text-red-500 dark:text-red-400"
                />
              ) : objective.count ? (
                " "
              ) : null}
              {objective.count ? (
                <span className="whitespace-nowrap font-black text-orange-600 dark:text-orange-300">
                  ×{objective.count.toLocaleString()}
                </span>
              ) : null}
              <CopyTextButton
                variant="icon"
                locale={locale}
                getText={() => {
                  const url = new URL(window.location.href);
                  url.searchParams.set("objective", objective.objective_id);
                  url.hash = "";
                  return url.href;
                }}
              />
            </p>
            {locationButton(
              "hidden h-[32px] shrink-0 px-[12px] text-[13px] md:inline-flex",
            )}
          </div>
          {objective.maps.length > 0 && (
            <Link
              href={`/map-of-tarkov/${objective.maps[0].normalized_name}`}
              title={objective.maps
                .map((map) =>
                  getLocalizedValue(
                    map as unknown as Record<string, unknown>,
                    locale,
                    "name",
                    map.name_en,
                  ),
                )
                .join(" · ")}
              className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#e9ebef] py-[3px] pl-2 pr-2.5 text-[12.5px] font-bold text-gray-600 hover:text-orange-700 dark:bg-[#2a313b] dark:text-slate-300 dark:hover:text-orange-300"
            >
              <MapPin size={14} aria-hidden="true" />
              {objective.maps.length >= 8
                ? objectiveLabels[locale].allMaps
                : objective.maps.length >= 4
                  ? objectiveLabels[locale].maps(objective.maps.length)
                  : objective.maps
                      .map((map) =>
                        getLocalizedValue(
                          map as unknown as Record<string, unknown>,
                          locale,
                          "name",
                          map.name_en,
                        ),
                      )
                      .join(" · ")}
            </Link>
          )}
          {objective.required_keys.length > 0 && (
            <QuestItemSection
              title={copy.keys}
              items={objective.required_keys}
              locale={locale}
              keys
            />
          )}
          {objective.items.length > 0 && (
            <QuestItemSection
              title={copy.items}
              items={objective.items.map(({ item }) => item)}
              locale={locale}
              foundInRaid={objective.found_in_raid === true}
            />
          )}
        </div>
      </div>
      {locationButton("mt-[14px] flex h-[40px] w-full text-[14px] md:hidden")}
    </article>
  );
}

function QuestRelationSection({
  title,
  emptyLabel,
  items,
  locale,
}: {
  title: string;
  emptyLabel: string;
  items: QuestRelatedEntry[];
  locale: Locale;
}) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm dark:border-[#2a3038] dark:bg-[#181c21]">
      <h2 className="text-xs font-black text-gray-700 dark:text-gray-200">{title}</h2>
      {items.length > 0 ? (
        <ExpandableList
          items={items}
          className="mt-2 grid gap-1.5"
          copy={copyByLocale[locale]}
          getKey={(item) => item.id}
          renderItem={(item) => (
            <Link
              href={`/quest/detail/${item.normalized_name}`}
              className="flex items-center justify-between gap-2 rounded-md border border-gray-200 bg-gray-50 px-3 py-1.5 text-sm font-semibold text-gray-700 transition hover:border-orange-300 hover:text-orange-500 dark:border-[#2a3038] dark:bg-[#20242b] dark:text-gray-300 dark:hover:border-orange-500 dark:hover:text-orange-300"
            >
              <span className="min-w-0 truncate">
                {getLocalizedValue(
                  item as unknown as Record<string, unknown>,
                  locale,
                  "name",
                  item.name_en,
                )}
              </span>
              <QuestAffinityBadge affinityType={item.affinity_type} compact locale={locale} />
            </Link>
          )}
        />
      ) : (
        <p className="mt-2 rounded-md border border-dashed border-gray-200 bg-gray-50 px-3 py-1.5 text-sm text-gray-500 dark:border-[#2a3038] dark:bg-[#20242b]/60 dark:text-gray-400">
          {emptyLabel}
        </p>
      )}
    </section>
  );
}

const objectiveLabels = {
  ko: {
    maps: (n: number) => `지도 ${n}곳`,
    allMaps: "모든 지도",
    anyOf: (n: number) => `${n}종 중 선택`,
    anyItem: "아무 아이템",
    raid: "인레이드 필수",
  },
  en: {
    maps: (n: number) => `${n} maps`,
    allMaps: "All maps",
    anyOf: (n: number) => `Any of ${n}`,
    anyItem: "Any item",
    raid: "Found in raid",
  },
  ja: {
    maps: (n: number) => `${n}マップ`,
    allMaps: "全マップ",
    anyOf: (n: number) => `${n}種から選択`,
    anyItem: "任意のアイテム",
    raid: "レイド内入手必須",
  },
};

function QuestItemSection({
  title,
  items,
  locale,
  keys = false,
  foundInRaid = false,
}: {
  title: string;
  items: QuestDetailItem[];
  locale: Locale;
  keys?: boolean;
  foundInRaid?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const labels = objectiveLabels[locale];
  const tiles = !keys && items.length >= 5;
  const visible = tiles && !expanded ? items.slice(0, 10) : items;
  return (
    <div className="mt-3">
      <h3 className="mb-1.5 flex flex-wrap items-center gap-2 text-xs font-extrabold text-gray-500 dark:text-gray-400">
        {foundInRaid && (
          <span className="rounded bg-orange-100 px-1.5 py-px text-[11.5px] text-orange-700 dark:bg-orange-500/15 dark:text-orange-400">
            {labels.raid}
          </span>
        )}
        {!keys && items.length > 1 && items.length <= 200
          ? labels.anyOf(items.length)
          : title}
      </h3>
      {!keys && items.length > 200 ? (
        <p className="text-sm font-bold">{labels.anyItem}</p>
      ) : (
        <div className={cn("flex flex-wrap", tiles ? "gap-1.5" : "gap-2")}>
          {visible.map((item) => {
            const name = getLocalizedValue(
              item as unknown as Record<string, unknown>,
              locale,
              "name",
              item.name_en,
            );
            return (
              <Link
                key={item.id}
                href={`/item/info/${item.normalized_name}`}
                target="_blank"
                rel="noopener noreferrer"
                title={name}
                aria-label={name}
                className={cn(
                  "inline-flex min-w-0 items-center justify-center border border-gray-200 bg-white hover:border-orange-500 focus-visible:outline-2 focus-visible:outline-accent dark:border-[#39414d] dark:bg-[#252a32]",
                  tiles
                    ? "size-[46px] rounded-md md:size-[52px]"
                    : "max-w-full gap-2.5 rounded-lg py-1 pl-1 pr-3",
                )}
              >
                {item.image && (
                  <Image
                    unoptimized
                    src={item.image}
                    alt=""
                    width={120}
                    height={40}
                    className={cn(
                      "w-auto shrink-0 object-contain",
                      tiles
                        ? "max-h-[42px] max-w-[42px] md:max-h-12 md:max-w-12"
                        : keys
                          ? "h-8 max-w-24"
                          : "h-10 max-w-24 md:max-w-[120px]",
                    )}
                  />
                )}
                {!tiles && (
                  <span
                    className={cn(
                      "break-words font-medium",
                      keys ? "text-[13px]" : "text-sm",
                    )}
                  >
                    {name}
                  </span>
                )}
              </Link>
            );
          })}
          {tiles && items.length > 10 && (
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((value) => !value)}
              className="size-[46px] rounded-md border border-gray-200 bg-white text-[13px] font-black text-orange-700 hover:border-orange-500 focus-visible:outline-2 focus-visible:outline-accent md:size-[52px] dark:border-[#39414d] dark:bg-[#252a32] dark:text-orange-300"
            >
              {expanded
                ? copyByLocale[locale].showLess
                : `+${items.length - 10}`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const rewardSurface =
  "border border-gray-200 bg-gray-50 dark:border-[#39414d] dark:bg-[#20242b]";
const rewardAccent =
  "text-[15px] font-black text-orange-600 dark:text-orange-300";

function RewardChip({
  badge,
  name,
  value,
  tone,
}: {
  badge: ReactNode;
  name?: string;
  value: string;
  tone: string;
}) {
  return (
    <div
      className={cn(
        rewardSurface,
        "inline-flex min-h-9 max-w-full items-center gap-2 rounded-full pl-1.5 pr-3.5 font-bold md:min-h-10",
      )}
    >
      {badge}
      {name && <span className="text-sm">{name}</span>}
      <span className={cn("text-[15px] font-black md:text-base", tone)}>
        {value}
      </span>
    </div>
  );
}

function ExperienceReward({
  value,
}: {
  title: string;
  value: number;
  locale: Locale;
}) {
  return (
    <RewardChip
      badge={
        <span className="inline-flex h-7 items-center rounded-full bg-orange-100 px-2 text-xs font-black tracking-wide text-orange-700 dark:bg-[#3b2414] dark:text-orange-400">
          EXP
        </span>
      }
      value={formatSignedNumber(value)}
      tone="text-orange-600 dark:text-orange-300"
    />
  );
}

function StandingSection({
  items,
  locale,
}: {
  title: string;
  items: QuestRewardStanding[];
  locale: Locale;
}) {
  return items.map(({ trader, standing }) => (
    <RewardChip
      key={trader.id}
      badge={
        trader.image && (
          <Image
            src={trader.image}
            alt=""
            width={28}
            height={28}
            className="size-7 rounded-full object-cover"
          />
        )
      }
      name={getLocalizedValue(
        trader as unknown as Record<string, unknown>,
        locale,
        "name",
        trader.name_en,
      )}
      value={formatSignedNumber(standing)}
      tone={
        standing < 0
          ? "text-red-600 dark:text-red-300"
          : "text-green-600 dark:text-green-300"
      }
    />
  ));
}

function SkillSection({
  title,
  items,
  locale,
}: {
  title: string;
  items: QuestRewardSkill[];
  locale: Locale;
}) {
  return items.map((item, index) => (
    <RewardChip
      key={`${item.name_en}-${index}`}
      badge={
        <span className="inline-flex h-7 items-center rounded-full bg-sky-100 px-2 text-xs font-black tracking-wide text-sky-700 dark:bg-[#13304a] dark:text-sky-300">
          {title}
        </span>
      }
      name={getLocalizedValue(
        item as unknown as Record<string, unknown>,
        locale,
        "name",
        item.name_en,
      )}
      value={formatSignedNumber(item.skill_level)}
      tone={
        item.skill_level < 0
          ? "text-red-600 dark:text-red-300"
          : "text-green-600 dark:text-green-300"
      }
    />
  ));
}

function RewardTile({
  name,
  image,
  href,
  children,
  fallback,
}: {
  name: string;
  image: string | null;
  href?: string;
  children?: ReactNode;
  fallback?: ReactNode;
}) {
  const body = (
    <>
      <span className="relative grid h-12 w-24 shrink-0 place-items-center overflow-hidden rounded-[3px] md:h-[60px] md:w-[120px]">
        {image ? (
          <Image
            src={image}
            alt=""
            fill
            sizes="(max-width: 767px) 96px, 120px"
            className="object-contain"
          />
        ) : (
          fallback
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-[15px] font-extrabold leading-[1.35] text-gray-900 group-hover:text-orange-600 dark:text-gray-100 dark:group-hover:text-orange-300">
          {name}
        </span>
        {children && (
          <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[13px] font-bold text-gray-600 dark:text-gray-400">
            {children}
          </span>
        )}
      </span>
    </>
  );
  const className = cn(
    rewardSurface,
    "group flex min-h-14 min-w-0 items-center gap-3 rounded-[10px] py-2 pl-2 pr-3 transition-colors md:min-h-16 md:gap-3.5 md:py-2.5 md:pl-2.5 md:pr-4",
  );
  return href ? (
    <Link
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        className,
        "hover:border-orange-500 focus-visible:outline-2 focus-visible:outline-accent",
      )}
    >
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

function RewardItemTile({
  item,
  locale,
  children,
}: {
  item: QuestDetailItem;
  locale: Locale;
  children: ReactNode;
}) {
  return (
    <RewardTile
      name={getLocalizedValue(
        item as unknown as Record<string, unknown>,
        locale,
        "name",
        item.name_en,
      )}
      image={item.image}
      href={`/item/info/${item.normalized_name}`}
    >
      {children}
    </RewardTile>
  );
}

function RewardItemSection({
  title,
  rewards,
  locale,
}: {
  title: string;
  rewards: QuestRewardItem[];
  locale: Locale;
}) {
  return (
    <RewardGroup title={title} copy={copyByLocale[locale]}>
      {rewards.map(({ item, quantity }) => (
        <RewardItemTile
          key={`${item.id}-${quantity}`}
          item={item}
          locale={locale}
        >
          <strong className={rewardAccent}>×{quantity.toLocaleString()}</strong>
        </RewardItemTile>
      ))}
    </RewardGroup>
  );
}

function OfferSection({
  title,
  items,
  locale,
}: {
  title: string;
  items: QuestRewardOfferUnlock[];
  locale: Locale;
}) {
  return (
    <RewardGroup title={title} copy={copyByLocale[locale]}>
      {items.map(({ offer_id, item, trader, level }) => {
        const name = trader
          ? getLocalizedValue(
              trader as unknown as Record<string, unknown>,
              locale,
              "name",
              trader.name_en,
            )
          : "";
        const meta = (
          <>
            {trader?.image && (
              <Image
                src={trader.image}
                alt=""
                width={22}
                height={22}
                className="size-[22px] rounded-[5px] object-cover"
              />
            )}
            {name && (
              <span>{locale === "en" ? `Buy from ${name} at` : name}</span>
            )}
            <strong className={rewardAccent}>LL{level}</strong>
            {name && locale !== "en" && (
              <span>{locale === "ko" ? "에서 구매" : "で購入"}</span>
            )}
          </>
        );
        return item ? (
          <RewardItemTile key={offer_id} item={item} locale={locale}>
            {meta}
          </RewardItemTile>
        ) : (
          <RewardTile key={offer_id} name={offer_id} image={null}>
            {meta}
          </RewardTile>
        );
      })}
    </RewardGroup>
  );
}

function CraftSection({
  title,
  items,
  locale,
}: {
  title: string;
  items: QuestRewardCraftUnlock[];
  locale: Locale;
}) {
  return (
    <RewardGroup title={title} copy={copyByLocale[locale]}>
      {items.map(({ craft_id, station_level, reward_item, station }) => {
        const name = station
          ? getLocalizedValue(
              station as unknown as Record<string, unknown>,
              locale,
              "name",
              station.name_en ?? "",
            )
          : "";
        const meta = (
          <>
            {station && (
              <span className="size-[22px] shrink-0">
                {station.image ? (
                  <Image src={station.image} alt="" width={22} height={22} />
                ) : (
                  getStationSVG(station.id, 22, 22, "currentColor")
                )}
              </span>
            )}
            {locale === "en" && <span>Craft at{name ? ` ${name}` : ""}</span>}
            {locale !== "en" && name && <span>{name}</span>}
            <strong className={rewardAccent}>Lv.{station_level}</strong>
            {locale !== "en" && (
              <span>{locale === "ko" ? "에서 제작" : "で製作"}</span>
            )}
          </>
        );
        return reward_item ? (
          <RewardItemTile key={craft_id} item={reward_item} locale={locale}>
            {meta}
          </RewardItemTile>
        ) : (
          <RewardTile key={craft_id} name={craft_id} image={null}>
            {meta}
          </RewardTile>
        );
      })}
    </RewardGroup>
  );
}

function RewardGroup({
  title,
  children,
  copy,
}: {
  title: string;
  children: ReactNode;
  copy: (typeof copyByLocale)[Locale];
}) {
  return (
    <div className="mt-5 min-w-0">
      <h3 className="mb-2 text-sm font-extrabold text-gray-700 dark:text-gray-300">
        {title}
        <span className="ml-1 font-bold text-gray-500 dark:text-gray-400">
          {Children.count(children)}
        </span>
      </h3>
      <ExpandableChildren
        copy={copy}
        className="grid min-w-0 grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] gap-2.5"
      >
        {children}
      </ExpandableChildren>
    </div>
  );
}

function RewardPhase({
  title,
  className,
  children,
}: {
  title?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      {title && (
        <h3 className="mb-3 flex items-center gap-3 text-[15px] font-black after:flex-1 after:border-t after:border-dashed after:border-line">
          {title}
        </h3>
      )}
      {children}
    </div>
  );
}

function CustomizationSection({
  title,
  items,
  locale,
  relatedItemsLabel,
}: {
  title: string;
  items: QuestCustomization[];
  locale: Locale;
  relatedItemsLabel: string;
}) {
  return (
    <RewardGroup title={title} copy={copyByLocale[locale]}>
      {items.map((customization) => (
        <CustomizationCard
          key={customization.id}
          customization={customization}
          locale={locale}
          relatedItemsLabel={relatedItemsLabel}
        />
      ))}
    </RewardGroup>
  );
}

function CustomizationCard({
  customization,
  locale,
  relatedItemsLabel,
}: {
  customization: QuestCustomization;
  locale: Locale;
  relatedItemsLabel: string;
}) {
  const name =
    customization[`name_${locale}`]?.trim() ||
    customization.name_en?.trim() ||
    customizationFallbackNames[customization.id] ||
    copyByLocale[locale].unnamedReward;
  const type = getLocalizedValue(
    customization as unknown as Record<string, unknown>,
    locale,
    "customization_type_name",
    customization.customization_type_name_en ??
      customization.customization_type ??
      "",
  );
  return (
    <article className="min-w-0">
      <RewardTile
        name={name}
        image={customization.image_link}
        fallback={<Palette className="size-7 text-gray-400" />}
      >
        {type && (
          <span className="rounded-[5px] bg-gray-200 px-2 py-0.5 text-xs text-gray-700 dark:bg-[#2a3038] dark:text-gray-300">
            {type}
          </span>
        )}
      </RewardTile>
      {customization.items.length > 0 && (
        <div className="px-3 pb-3">
          <p className="py-2 text-[11px] font-bold text-gray-500 dark:text-gray-400">
            {relatedItemsLabel}
          </p>
          <div className="grid gap-2">
            {customization.items.map((item) => (
              <CustomizationItemCard
                key={item.id}
                item={item}
                locale={locale}
              />
            ))}
          </div>
        </div>
      )}
    </article>
  );
}

function CustomizationItemCard({ item, locale }: { item: QuestCustomizationItem; locale: Locale }) {
  const name =
    item[`name_${locale}`]?.trim() ||
    item.name_en?.trim() ||
    copyByLocale[locale].unnamedReward;
  const content = (
    <>
      {item.image ? (
        <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded bg-gray-100 dark:bg-[#20242b]">
          <Image src={item.image} alt="" fill sizes="32px" className="object-contain" />
        </span>
      ) : null}
      <span className="min-w-0 flex-1 truncate">{name}</span>
    </>
  );
  const className = "flex min-w-0 items-center gap-2 rounded-md border border-gray-200 bg-gray-50 p-2 text-xs dark:border-[#2a3038] dark:bg-[#20242b]";

  return item.normalized_name ? (
    <Link href={`/item/info/${item.normalized_name}`} target="_blank" rel="noopener noreferrer" className={`${className} hover:border-orange-300 hover:text-orange-500 dark:hover:border-orange-500 dark:hover:text-orange-300`}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}

function ItemCard({
  item,
  locale,
  meta,
}: {
  item: QuestDetailItem;
  locale: Locale;
  meta?: string;
}) {
  const itemName = getLocalizedValue(
    item as unknown as Record<string, unknown>,
    locale,
    "name",
    item.name_en,
  );

  return (
    <Link
      href={`/item/info/${item.normalized_name}`}
      target="_blank"
      rel="noopener noreferrer"
      className="flex min-w-0 w-full items-center gap-3 overflow-hidden rounded-lg border border-gray-200 bg-white p-3 text-sm transition hover:border-orange-300 hover:text-orange-500 dark:border-[#2a3038] dark:bg-[#181c21] dark:text-gray-300 dark:hover:border-orange-500 dark:hover:text-orange-300"
    >
      {item.image ? (
        <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md bg-gray-100 dark:bg-[#20242b]">
          <Image src={item.image} alt={itemName} fill sizes="40px" className="object-contain" />
        </span>
      ) : null}
      <span className="min-w-0 flex-1 truncate">{itemName}</span>
      {meta ? (
        <span className="shrink-0 rounded-full bg-orange-50 px-2 py-1 text-[11px] font-bold text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">
          {meta}
        </span>
      ) : null}
    </Link>
  );
}
