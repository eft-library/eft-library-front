import type { Locale } from "@/i18n/config";

interface LocalizedValue {
  ko: string;
  en: string;
  ja: string;
}

const bossUiCopy = {
  pageTitle: {
    ko: "보스",
    en: "Boss",
    ja: "ボス",
  },
  pageDescription: {
    ko: "보스 정보, 스폰 지역, 체력, 장비 정보를 실제 V3 응답 기준으로 확인할 수 있습니다.",
    en: "Review boss info, spawn maps, health, and gear from live V3 responses.",
    ja: "ボス情報、出現マップ、体力、装備を V3 レスポンス基準で確認できます。",
  },
  groupLabel: {
    ko: "분류",
    en: "Category",
    ja: "分類",
  },
  selectorLabel: {
    ko: "보스",
    en: "Boss",
    ja: "ボス",
  },
  photoLabel: {
    ko: "사진",
    en: "Photo",
    ja: "写真",
  },
  nameLabel: {
    ko: "이름",
    en: "Name",
    ja: "名前",
  },
  factionLabel: {
    ko: "소속",
    en: "Faction",
    ja: "勢力",
  },
  locationLabel: {
    ko: "위치",
    en: "Location",
    ja: "場所",
  },
  spawnRateLabel: {
    ko: "스폰 확률",
    en: "Spawn rate",
    ja: "出現率",
  },
  totalHealthLabel: {
    ko: "총 체력",
    en: "Total health",
    ja: "総体力",
  },
  spawnLabel: {
    ko: "스폰 정보",
    en: "Spawn info",
    ja: "出現情報",
  },
  lootLabel: {
    ko: "주요 장비",
    en: "Main loadout",
    ja: "主要装備",
  },
  followersLabel: {
    ko: "추종자",
    en: "Followers",
    ja: "フォロワー",
  },
  guideLabel: {
    ko: "공략",
    en: "Guide",
    ja: "ガイド",
  },
  healthBreakdownLabel: {
    ko: "부위별 체력",
    en: "Health breakdown",
    ja: "部位ごとの体力",
  },
  noFollowersLabel: {
    ko: "표시할 팔로워가 없습니다.",
    en: "There are no followers to display.",
    ja: "表示するフォロワーがありません。",
  },
  noSpawnLabel: {
    ko: "등록된 스폰 정보가 없습니다.",
    en: "No spawn entries are available.",
    ja: "登録された出現情報がありません。",
  },
  noGuideLabel: {
    ko: "등록된 공략이 없습니다.",
    en: "There is no guide content yet.",
    ja: "登録されたガイドがありません。",
  },
  noLootLabel: {
    ko: "등록된 장비 정보가 없습니다.",
    en: "There are no listed items.",
    ja: "登録された装備情報がありません。",
  },
} satisfies Record<string, LocalizedValue>;

export const bossGroups = [
  {
    key: "map",
    label: { ko: "맵 고유 보스", en: "Map bosses", ja: "マップ固有のボス" },
    ids: ["bossBully", "bossTagilla", "bossKojaniy", "bossKilla", "bossSanitar", "bossGluhar", "bossZryachiy", "bossBoar", "bossKolontay"],
  },
  {
    key: "roaming",
    label: { ko: "여러 맵에 나오는 보스", en: "Roaming bosses", ja: "複数マップのボス" },
    ids: ["bossKnight", "followerBigPipe", "followerBirdEye", "bossPartisan", "sectantPriest"],
  },
  {
    key: "special",
    label: { ko: "특수 맵 보스", en: "Special map bosses", ja: "特殊マップのボス" },
    ids: ["bossPovadyr", "bossWedge", "bossTagillaAgro", "bossKillaAgro"],
  },
  {
    key: "faction",
    label: { ko: "세력", en: "Factions", ja: "勢力" },
    ids: ["PmcBot", "ExUsec", "blackDivision", "bossBullyBlackDiv", "pmcBotBlackDiv"],
  },
  {
    key: "event",
    label: { ko: "이벤트", en: "Event", ja: "イベント" },
    ids: ["gifter"],
  },
] satisfies { key: string; label: LocalizedValue; ids: string[] }[];

/** API 순서를 그대로 두고 분류별로 나눔. 목록에 없는 새 보스는 바로 앞 보스의 분류를 따라감 (순서는 DB sort_order 로 정함) */
export function groupBossEntries<T extends { id: string }>(entries: T[]) {
  let current = bossGroups[0].key;
  const byKey = new Map<string, T[]>();

  for (const entry of entries) {
    current = bossGroups.find((group) => group.ids.includes(entry.id))?.key ?? current;
    byKey.set(current, [...(byKey.get(current) ?? []), entry]);
  }

  return bossGroups.flatMap((group) => {
    const groupEntries = byKey.get(group.key);
    return groupEntries ? [{ ...group, entries: groupEntries }] : [];
  });
}

export function getBossPageCopy(locale: Locale) {
  return {
    pageTitle: bossUiCopy.pageTitle[locale],
    pageDescription: bossUiCopy.pageDescription[locale],
    groupLabel: bossUiCopy.groupLabel[locale],
    selectorLabel: bossUiCopy.selectorLabel[locale],
    photoLabel: bossUiCopy.photoLabel[locale],
    nameLabel: bossUiCopy.nameLabel[locale],
    factionLabel: bossUiCopy.factionLabel[locale],
    locationLabel: bossUiCopy.locationLabel[locale],
    spawnRateLabel: bossUiCopy.spawnRateLabel[locale],
    totalHealthLabel: bossUiCopy.totalHealthLabel[locale],
    spawnLabel: bossUiCopy.spawnLabel[locale],
    lootLabel: bossUiCopy.lootLabel[locale],
    followersLabel: bossUiCopy.followersLabel[locale],
    guideLabel: bossUiCopy.guideLabel[locale],
    healthBreakdownLabel: bossUiCopy.healthBreakdownLabel[locale],
    noFollowersLabel: bossUiCopy.noFollowersLabel[locale],
    noSpawnLabel: bossUiCopy.noSpawnLabel[locale],
    noGuideLabel: bossUiCopy.noGuideLabel[locale],
    noLootLabel: bossUiCopy.noLootLabel[locale],
  };
}
