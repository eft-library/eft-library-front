"use client";

import { Copy } from "lucide-react";
import { useTransientNotice } from "@/hooks/use-transient-notice";
import type { Locale } from "@/i18n/config";

const copyFeedback = {
  ko: ["링크 복사", "복사했습니다.", "복사하지 못했습니다."],
  en: ["Copy link", "Copied.", "Could not copy."],
  ja: ["リンクをコピー", "コピーしました。", "コピーできませんでした。"],
} satisfies Record<Locale, string[]>;

export function CopyTextButton({ locale, label, getText }: {
  locale: Locale;
  label?: string;
  getText: () => string;
}) {
  const [defaultLabel, copied, failed] = copyFeedback[locale];
  const { notice, showNotice } = useTransientNotice();
  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-2 text-xs">
      <button type="button" className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 font-semibold text-foreground hover:border-accent focus-visible:outline-2 focus-visible:outline-accent"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(getText());
            showNotice(copied);
          } catch {
            showNotice(failed);
          }
        }}>
        <Copy className="size-3.5 shrink-0" aria-hidden="true" />{label ?? defaultLabel}
      </button>
      <span role="status" className={notice ? "text-foreground" : "sr-only"}>{notice}</span>
    </span>
  );
}
