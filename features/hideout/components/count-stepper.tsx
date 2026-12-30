"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils/class-name";
import type { HideoutCopy } from "../copy";
import { maxItemCount } from "../progress";
import { focusRing } from "../ui";

const stepButton = `grid h-9 w-8 shrink-0 place-items-center @md:w-9 hover:bg-surface-elevated ${focusRing} focus-visible:-outline-offset-2`;

/** 가진 개수: − [숫자] / 필요한 개수 + */
export function CountStepper({ name, value, total, min = 0, max = maxItemCount, disabled, onChange, t }: {
  name: string;
  value: number;
  total: number;
  min?: number;
  max?: number;
  disabled: boolean;
  onChange: (value: number) => void;
  t: HideoutCopy;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const next = Math.min(max, Math.max(min, Number(draft)));
    if (draft !== "" && next !== value) onChange(next);
    setDraft(null);
  };

  return (
    <span className="inline-flex h-9 shrink-0 items-center overflow-hidden rounded-lg border border-gray-300 bg-surface dark:border-white/15">
      <button type="button" aria-label={t.remove(name)} disabled={disabled || value <= min} onClick={() => onChange(value - 1)} className={cn(stepButton, value <= min && "text-gray-400 dark:text-gray-500")}><Minus size={16} aria-hidden="true" /></button>
      <span className="flex items-center text-sm tabular-nums">
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-label={t.have(name)}
          disabled={disabled}
          value={draft ?? value}
          onFocus={(event) => {
            setDraft(String(value));
            const field = event.currentTarget;
            requestAnimationFrame(() => field.select());
          }}
          onChange={(event) => setDraft(event.target.value.replace(/\D/g, "").slice(0, String(max).length))}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
          className={cn("h-7 w-7 rounded bg-transparent text-right font-extrabold outline-none focus:bg-surface-elevated", value >= total && "text-emerald-700 dark:text-emerald-300")}
        />
        <span aria-hidden="true" className="min-w-5 pl-0.5 text-gray-600 dark:text-gray-300">/{total}</span>
      </span>
      <button type="button" aria-label={t.add(name)} disabled={disabled || value >= max} onClick={() => onChange(value + 1)} className={cn(stepButton, value >= max && "text-gray-400 dark:text-gray-500")}><Plus size={16} aria-hidden="true" /></button>
    </span>
  );
}
