import type { PriceSummaryRow } from "@/types/api/price";
import { priceTraders } from "./traders";

/** 정보 수집 시설 3레벨을 지으면 플리마켓 수수료 30% 할인 */
export const intelligenceCenterDiscount = 0.3;

export type SellableSummary = Pick<
  PriceSummaryRow,
  "flea_market_price" | "highest_trader_price" | "highest_trader_id"
>;

/**
 * 플리마켓 수수료는 아이템 기본 가격으로 정해지는데 우리 API 에 기본 가격이 없어서, 상인 최고가 ÷ 매입 배율로 거꾸로 구함
 * (2026-12-31 게임 데이터 5,100개와 대조: 오차 ±0.3%. 조립된 프리셋 몇 개만 더 벌어짐)
 */
export function estimateBasePrice(summary: SellableSummary) {
  const rate = summary.highest_trader_id ? priceTraders[summary.highest_trader_id]?.rate : undefined;
  return rate && summary.highest_trader_price ? summary.highest_trader_price / rate : null;
}

/** 플리마켓 수수료(1개). 위키 Trading 문서의 Tax 공식 */
export function getFleaFee(basePrice: number, price: number, discount = 0) {
  const offer = Math.log10(basePrice / price);
  const request = -offer;
  const fee =
    basePrice * 0.05 * 4 ** (offer > 0 ? offer ** 1.08 : offer) +
    price * 0.05 * 4 ** (request >= 0 ? request ** 1.08 : request);
  return Math.round(fee * (1 - discount));
}

/** 1개를 팔 때 손에 남는 돈. 플리마켓은 수수료를 뺀 값 */
export function getSellOptions(summary: SellableSummary, discount = 0) {
  const flea = summary.flea_market_price;
  const trader = summary.highest_trader_price;
  const basePrice = flea ? estimateBasePrice(summary) : null;
  const fee = flea && basePrice ? getFleaFee(basePrice, flea, discount) : null;
  const fleaNet = flea ? flea - (fee ?? 0) : null;
  const winner =
    fleaNet === null && !trader ? null
      : fleaNet !== null && fleaNet >= (trader ?? 0) ? "flea" as const : "trader" as const;

  return { flea, fee, fleaNet, trader, winner };
}

/** 목록에서 비교하는 값: 플리 최저가와 상인 최고가 중 높은 쪽 */
export function getBestPrice(summary: SellableSummary | null | undefined) {
  const best = Math.max(summary?.flea_market_price ?? 0, summary?.highest_trader_price ?? 0);
  return best || null;
}
