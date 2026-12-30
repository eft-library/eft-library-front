"use client";

import { SelectMenu } from "@/components/shared/select-menu";
import { useRouter } from "next/navigation";

import type { Locale } from "@/i18n/config";
import { pickLocalizedText } from "@/lib/utils/localized-text";
import type { BossSelectorEntry } from "@/types/api/boss";

export function BossSelector({
  bossId,
  entries,
  label,
  locale,
}: {
  bossId: string;
  entries: BossSelectorEntry[];
  label: string;
  locale: Locale;
}) {
  const router = useRouter();

  return (
    <label className="flex flex-col gap-2 text-sm text-gray-500 dark:text-gray-300 sm:flex-row sm:items-center">
      <span className="shrink-0">{label}</span>
      <SelectMenu
        label={label}
        value={bossId}
        onChange={(value) => router.push(`/boss/${value}`)}
        options={entries.map((entry) => ({ value: entry.normalized_name, label: pickLocalizedText(entry, locale) }))}
        className="w-full sm:w-44"
      />
    </label>
  );
}
