import { X } from "lucide-react";

import type { Locale } from "@/i18n/config";

const clearSearch = {
  ko: "검색어 지우기",
  en: "Clear search",
  ja: "検索語をクリア",
} satisfies Record<Locale, string>;

export function ClearFilterButton({
  locale,
  label,
  value,
  onClear,
}: {
  locale: Locale;
  label?: string;
  value?: string;
  onClear: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClear}
      className="inline-flex min-h-10 max-w-full items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:border-orange-500 hover:text-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 dark:border-slate-600 dark:bg-[#20242b] dark:text-gray-200 dark:hover:border-orange-400 dark:hover:text-orange-200 dark:focus-visible:outline-orange-400"
    >
      <X className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 wrap-anywhere">
        {label ?? clearSearch[locale]}{value ? <> · <bdi>{value}</bdi></> : null}
      </span>
    </button>
  );
}
