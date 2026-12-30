import type { Locale } from "@/i18n/config";

/** 아이템을 사 주는 상인. rate = 사 주는 값 ÷ 아이템 기본 가격 */
export const priceTraders: Readonly<Record<string, { en: string; ko: string; rate: number }>> = {
  "54cb50c76803fa8b248b4571": { en: "Prapor", ko: "프라퍼", rate: 0.41 },
  "54cb57776803fa99248b456e": { en: "Therapist", ko: "테라피스트", rate: 0.44 },
  "579dc571d53a0658a154fbec": { en: "Fence", ko: "펜스", rate: 0.25 },
  "58330581ace78e27b8b10cee": { en: "Skier", ko: "스키어", rate: 0.44 },
  "5935c25fb3acc3127c3d8cd9": { en: "Peacekeeper", ko: "피스키퍼", rate: 0.41 },
  "5a7c2eca46aef81a7ca2145d": { en: "Mechanic", ko: "메카닉", rate: 0.44 },
  "5ac3b934156ae10c4430e83c": { en: "Ragman", ko: "래그맨", rate: 0.44 },
  "5c0647fdd443bc2504c2d371": { en: "Jaeger", ko: "예거", rate: 0.44 },
  "6617beeaa9cfa777ca915b7c": { en: "Ref", ko: "레프", rate: 0.4 },
};

export function getPriceTraderName(id: string | null | undefined, locale: Locale) {
  const trader = id ? priceTraders[id] : undefined;
  return trader ? (locale === "ko" ? trader.ko : trader.en) : null;
}

export function getTraderImage(id: string) {
  return `https://assets.tarkov.dev/${id}.webp`;
}
