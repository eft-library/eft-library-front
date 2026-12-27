"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export interface SeasonOption {
  code: string;
  title: string;
  status: string;
  period: string | null;
}

export function SeasonPicker({ label, options, value, onChange }: {
  label: string;
  options: SeasonOption[];
  value: string;
  onChange: (code: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.code === value) ?? options[0];

  useEffect(() => {
    if (open) menu.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
  }, [open]);

  function close() {
    setOpen(false);
    button.current?.focus();
  }

  return (
    <div
      className="relative w-full sm:w-80"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${label}: ${selected.title}`}
        onClick={() => setOpen(!open)}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown") return;
          event.preventDefault();
          setOpen(true);
        }}
        className="flex min-h-12 w-full items-center gap-3 rounded-lg border border-line bg-surface px-4 text-left hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
      >
        <span className="min-w-0 flex-1 truncate text-sm font-bold">{selected.title}</span>
        <span className="shrink-0 text-xs text-gray-600 dark:text-gray-400">{selected.status}</span>
        <ChevronDown className={`size-4 shrink-0 text-gray-500 motion-safe:transition-transform dark:text-gray-400 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <div
          ref={menu}
          role="menu"
          aria-label={label}
          className="absolute inset-x-0 top-full z-20 mt-2 max-h-80 overflow-y-auto rounded-lg border border-line bg-surface p-1 shadow-lg"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              close();
              return;
            }
            if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
            event.preventDefault();
            const items = Array.from(menu.current?.querySelectorAll("button") ?? []);
            const index = items.findIndex((item) => item === document.activeElement);
            const next = { ArrowUp: (index + items.length - 1) % items.length, ArrowDown: (index + 1) % items.length, Home: 0, End: items.length - 1 }[event.key] ?? 0;
            items[next]?.focus();
          }}
        >
          {options.map((option) => {
            const checked = option.code === selected.code;
            return (
              <button
                key={option.code}
                type="button"
                role="menuitemradio"
                aria-checked={checked}
                tabIndex={-1}
                onClick={() => {
                  close();
                  if (!checked) onChange(option.code);
                }}
                className={`flex min-h-12 w-full items-center gap-3 rounded-md px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500 ${checked ? "bg-amber-50 dark:bg-amber-400/10" : "hover:bg-surface-elevated"}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{option.title}</span>
                  <span className="mt-0.5 block text-xs text-gray-600 dark:text-gray-400">{[option.status, option.period].filter(Boolean).join(" · ")}</span>
                </span>
                {checked && <Check className="size-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
