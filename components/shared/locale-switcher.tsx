"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

import { SelectMenu } from "@/components/shared/select-menu";
import { useAppStore } from "@/components/providers/app-store-provider";
import { setUserLocale } from "@/i18n/locale";
import { type Locale } from "@/i18n/config";

const languages = [
  { code: "ko", label: "한국어" },
  { code: "en", label: "English" },
  { code: "ja", label: "日本語" },
] as const satisfies ReadonlyArray<{ code: Locale; label: string }>;

interface LocaleSwitcherProps {
  label: string;
  locale: Locale;
}

export function LocaleSwitcher({ label, locale }: LocaleSwitcherProps) {
  const router = useRouter();
  const setUiLocale = useAppStore((state) => state.setUiLocale);
  const [isPending, startTransition] = useTransition();

  const handleLocaleChange = (nextLocale: Locale) => {
    startTransition(async () => {
      await setUserLocale(nextLocale);
      setUiLocale(nextLocale);
      router.refresh();
    });
  };

  return (
    <SelectMenu
      size="sm"
      label={label}
      value={locale}
      onChange={(value) => handleLocaleChange(value as Locale)}
      disabled={isPending}
      options={languages.map(({ code, label: name }) => ({ value: code, label: name }))}
      className="w-28"
    />
  );
}
