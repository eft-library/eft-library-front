"use client";

import { ChevronRight, Layers, Skull } from "lucide-react";
import { useRouter } from "next/navigation";

import { SelectMenu } from "@/components/shared/select-menu";
import { groupBossEntries } from "@/features/boss/config";
import type { Locale } from "@/i18n/config";
import { pickLocalizedText } from "@/lib/utils/localized-text";
import type { BossSelectorEntry } from "@/types/api/boss";

export function BossSelector({
  bossId,
  entries,
  groupLabel,
  label,
  locale,
}: {
  bossId: string;
  entries: BossSelectorEntry[];
  groupLabel: string;
  label: string;
  locale: Locale;
}) {
  const router = useRouter();
  const groups = groupBossEntries(entries);
  const selectedGroup =
    groups.find((group) => group.entries.some((entry) => entry.normalized_name === bossId)) ?? groups[0];

  function moveToBoss(normalizedName: string) {
    router.push(`/boss/${normalizedName}`);
  }

  if (!selectedGroup) {
    return null;
  }

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-[#252830] lg:flex-row lg:items-center">
      <SelectorField
        icon={<Layers className="h-4 w-4" />}
        label={groupLabel}
        value={selectedGroup.key}
        options={groups.map((group) => ({ value: group.key, label: group.label[locale] }))}
        onChange={(key) => {
          const first = groups.find((group) => group.key === key)?.entries[0];
          if (first && key !== selectedGroup.key) moveToBoss(first.normalized_name);
        }}
      />
      <ChevronRight className="hidden h-4 w-4 text-gray-400 lg:block" />
      <SelectorField
        icon={<Skull className="h-4 w-4" />}
        label={label}
        value={bossId}
        options={selectedGroup.entries.map((entry) => ({
          value: entry.normalized_name,
          label: pickLocalizedText(entry, locale),
        }))}
        onChange={moveToBoss}
      />
    </section>
  );
}

function SelectorField({
  icon,
  label,
  value,
  options,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="grid w-full gap-2 sm:w-64">
      <span className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 dark:text-gray-300">
        {icon}
        {label}
      </span>
      <SelectMenu label={label} value={value} onChange={onChange} options={options} className="w-full" />
    </label>
  );
}
