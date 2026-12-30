"use client";

import { SelectMenu } from "@/components/shared/select-menu";
import type { Locale } from "@/i18n/config";
import type { PriceSeason } from "@/types/api/price";

const copy = {
  ko: {
    label: "시즌",
    select: "시즌 선택",
    current: "현재",
    empty: "등록된 시즌 없음",
    loading: "시즌 불러오는 중",
    error: "시즌을 불러오지 못했습니다",
    retry: "다시 시도",
  },
  en: {
    label: "Season",
    select: "Select a season",
    current: "Current",
    empty: "No seasons available",
    loading: "Loading seasons",
    error: "Failed to load seasons",
    retry: "Retry",
  },
  ja: {
    label: "シーズン",
    select: "シーズンを選択",
    current: "現在",
    empty: "シーズンがありません",
    loading: "シーズンを読み込み中",
    error: "シーズンを読み込めませんでした",
    retry: "再試行",
  },
};

export function SeasonSelect({
  locale,
  seasons,
  value,
  onChange,
  isLoading,
  isError,
  onRetry,
}: {
  locale: Locale;
  seasons: PriceSeason[];
  value: string | undefined;
  onChange: (value: string) => void;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const text = copy[locale];
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className="shrink-0 font-semibold">{text.label}</span>
        <SelectMenu
          label={text.label}
          value={value}
          onChange={onChange}
          disabled={isLoading || isError || !seasons.length}
          placeholder={isLoading ? text.loading : isError ? text.error : seasons.length ? text.select : text.empty}
          options={seasons.map((season) => ({
            value: season.id,
            label: season.name ?? season.id,
            note: season.is_current ? text.current : undefined,
          }))}
          className="w-60"
        />
      </div>
      {isError ? (
        <button
          type="button"
          onClick={onRetry}
          className="rounded px-2 py-1 text-orange-700 hover:underline focus-visible:outline-2 dark:text-orange-300"
        >
          {text.retry}
        </button>
      ) : null}
    </div>
  );
}
