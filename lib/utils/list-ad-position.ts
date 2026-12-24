/** 긴 목록 중간 광고: every 개마다 하나, 최대 max 개. 뒤에 every/3 개도 안 남으면 넣지 않음 */
export function isListAdPosition(index: number, total: number, every: number, max = 2) {
  return index > 0 && index % every === 0 && index / every <= max && total - index >= every / 3;
}
