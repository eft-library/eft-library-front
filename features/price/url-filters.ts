export function getPriceMode(value: string | null) {
  return value === "pve" || value === "pvp-season" ? value : "pvp";
}

export function getPricePage(value: string | null) {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

export function priceModeParam(mode: ReturnType<typeof getPriceMode>) {
  return mode === "pvp" ? null : mode;
}

export function pricePageParam(page: number) {
  return page === 1 ? null : String(page);
}

export const priceViewStorageKey = "eft-library:price-view";
