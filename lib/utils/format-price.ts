import type { Locale } from "@/i18n/config";

export function formatPrice(value: number | null, locale: Locale) {
  if (value === null) {
    return "-";
  }

  const formattedValue = new Intl.NumberFormat(locale === "ko" ? "ko-KR" : locale === "ja" ? "ja-JP" : "en-US").format(
    value,
  );

  return `${formattedValue} ₽`;
}
