"use client";

import { Copy, Link2 } from "lucide-react";
import { useTransientNotice } from "@/hooks/use-transient-notice";
import type { Locale } from "@/i18n/config";

const copyFeedback = {
  ko: ["링크 복사", "복사했습니다.", "복사하지 못했습니다."],
  en: ["Copy link", "Copied.", "Could not copy."],
  ja: ["リンクをコピー", "コピーしました。", "コピーできませんでした。"],
} satisfies Record<Locale, string[]>;

export function CopyTextButton({
  locale,
  label,
  getText,
  variant = "text",
}: {
  locale: Locale;
  label?: string;
  variant?: "text" | "icon";
  getText: () => string;
}) {
  const [defaultLabel, copied, failed] = copyFeedback[locale];
  const { notice, showNotice } = useTransientNotice(
    variant === "icon" ? 1500 : 2200,
  );
  const icon = variant === "icon";
  return (
    <span
      className={
        icon
          ? "relative ml-1 inline-block align-[-6px]"
          : "inline-flex min-w-0 flex-wrap items-center gap-2 text-xs"
      }
    >
      <button
        type="button"
        aria-label={label ?? defaultLabel}
        className={
          icon
            ? "inline-flex size-6 items-center justify-center rounded-md text-gray-500 opacity-60 transition-opacity hover:text-orange-600 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-accent md:opacity-0 md:group-hover:opacity-100 dark:text-gray-400 dark:hover:text-orange-300 [@media(hover:none)]:opacity-60"
            : "inline-flex min-h-9 items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 font-semibold text-foreground hover:border-accent focus-visible:outline-2 focus-visible:outline-accent"
        }
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(getText());
            showNotice(copied);
          } catch {
            showNotice(failed);
          }
        }}
      >
        {icon ? (
          <Link2 size={16} aria-hidden="true" />
        ) : (
          <>
            <Copy className="size-3.5 shrink-0" aria-hidden="true" />
            {label ?? defaultLabel}
          </>
        )}
      </button>
      <span
        role="status"
        className={
          notice
            ? icon
              ? "absolute bottom-full left-1/2 z-10 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-gray-900 px-2 py-1 text-xs font-bold text-white dark:bg-gray-100 dark:text-gray-900"
              : "text-foreground"
            : "sr-only"
        }
      >
        {notice}
      </span>
    </span>
  );
}
