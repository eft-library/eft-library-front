"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChartNoAxesCombined } from "lucide-react";

import type { Locale } from "@/i18n/config";
import { getPriceMode, priceModeParam, priceViewStorageKey } from "../url-filters";

const priceLinkLabel = {
  ko: "시세 보기",
  en: "View prices",
  ja: "相場を見る",
} satisfies Record<Locale, string>;

export function ItemPriceLink({ slug, name, locale }: { slug: string; name: string; locale: Locale }) {
  const [savedView, setSavedView] = useState("");

  useEffect(() => {
    try {
      setSavedView(localStorage.getItem(priceViewStorageKey) ?? "");
    } catch {
      // The link can use the default price view when browser storage is unavailable.
    }
  }, []);

  const savedParams = new URLSearchParams(savedView);
  const params = new URLSearchParams({ q: name, item: slug });
  const mode = priceModeParam(getPriceMode(savedParams.get("mode")));
  const season = savedParams.get("season");
  if (mode) params.set("mode", mode);
  if (season) params.set("season", season);

  return (
    <Link
      href={`/price?${params}#price-detail`}
      className="inline-flex min-h-10 items-center gap-2 rounded-md border border-orange-200 bg-white px-3 py-2 text-sm font-semibold text-orange-800 hover:border-orange-500 hover:bg-orange-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500 dark:border-orange-400/40 dark:bg-[#252830] dark:text-orange-200 dark:hover:bg-orange-400/15"
    >
      <ChartNoAxesCombined className="size-4" aria-hidden="true" />
      {priceLinkLabel[locale]}
    </Link>
  );
}
