"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils/class-name";

export interface SelectMenuOption {
  value: string;
  label: string;
  /** 이름 아래 작은 설명 (기간 등) */
  description?: string;
  /** 닫힌 상태에서 오른쪽에 나오는 짧은 말 (현재 등) */
  note?: string;
}

/**
 * 사이트 전체에서 쓰는 선택 목록. 닫힌 모습은 UI Pattern Atlas 의 셀렉트, 펼친 모습은 리스트박스.
 * size: md 44px(페이지·폼), sm 36px(헤더·라이브맵 패널)
 */
export function SelectMenu({
  label,
  options,
  value,
  onChange,
  size = "md",
  placeholder,
  disabled,
  icon,
  className,
  id: buttonId,
}: {
  label: string;
  options: readonly SelectMenuOption[];
  value: string | undefined;
  onChange: (value: string) => void;
  size?: "md" | "sm";
  placeholder?: string;
  disabled?: boolean;
  icon?: ReactNode;
  className?: string;
  id?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [place, setPlace] = useState<CSSProperties>();
  const [layer, setLayer] = useState<Element>();
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const selectedIndex = options.findIndex((option) => option.value === value);
  const selected = options[selectedIndex];

  function show() {
    if (disabled || !options.length) return;
    setActive(Math.max(selectedIndex, 0));
    setOpen(true);
  }

  function choose(index: number) {
    setOpen(false);
    const next = options[index];
    if (next && next.value !== value) onChange(next.value);
  }

  // 잘리는 칸(채팅·신고 창) 안에서도 다 보이도록 화면 기준으로 띄움. 아래가 좁으면 위로 펼침
  useLayoutEffect(() => {
    if (!open || !button.current) return;
    // 대화창(dialog)·전체 화면에서는 그 안에 띄워야 가려지지 않음
    setLayer(button.current.closest("dialog") ?? document.fullscreenElement ?? document.body);
    const rect = button.current.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const upward = below < 200 && above > below;
    setPlace({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 160) - 8)),
      minWidth: Math.max(rect.width, 160),
      maxWidth: Math.max(rect.width, Math.min(360, window.innerWidth - 16)),
      maxHeight: Math.min(320, upward ? above : below),
      ...(upward ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event.target instanceof Node && list.current?.contains(event.target)) return;
      if (event.type === "pointerdown" && event.target instanceof Node && button.current?.contains(event.target)) return;
      setOpen(false);
    };
    window.addEventListener("pointerdown", close, true);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("pointerdown", close, true);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  useEffect(() => {
    if (open && place) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, open, place]);

  const rowHeight = size === "sm" ? "min-h-9" : "min-h-11";

  return (
    <>
      <button
        ref={button}
        id={buttonId}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          const { key } = event;
          if (!open) {
            if (key === "ArrowDown" || key === "ArrowUp") {
              event.preventDefault();
              show();
            }
            return;
          }
          if (key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
          } else if (key === "Enter" || key === " ") {
            event.preventDefault();
            choose(active);
          } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(key)) {
            event.preventDefault();
            const last = options.length - 1;
            setActive(key === "Home" ? 0 : key === "End" ? last : key === "ArrowDown" ? Math.min(active + 1, last) : Math.max(active - 1, 0));
          } else if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
            const now = event.timeStamp;
            typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : "") + key.toLowerCase(), at: now };
            const found = options.findIndex((option) => option.label.toLowerCase().startsWith(typed.current.text));
            if (found >= 0) setActive(found);
          }
        }}
        className={cn(
          "inline-flex min-w-0 items-center gap-2 rounded-lg border border-gray-300 bg-surface text-left text-sm font-semibold text-foreground hover:border-gray-400 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent disabled:opacity-60 dark:border-white/15 dark:hover:border-white/30",
          size === "sm" ? "h-9 px-3" : "h-11 px-3.5",
          open && "border-gray-400 dark:border-white/30",
          className,
        )}
      >
        {icon}
        <span className={cn("min-w-0 flex-1 truncate", !selected && "text-gray-500 dark:text-gray-400")}>
          {selected?.label ?? placeholder ?? label}
        </span>
        {selected?.note ? <span className="shrink-0 text-xs font-medium text-gray-600 dark:text-gray-400">{selected.note}</span> : null}
        <ChevronDown aria-hidden="true" className={cn("size-4 shrink-0 text-gray-500 motion-safe:transition-transform dark:text-gray-400", open && "rotate-180")} />
      </button>
      {open && place && layer
        ? createPortal(
            <div
              ref={list}
              id={`${id}-list`}
              role="listbox"
              aria-label={label}
              style={place}
              // 버튼에 초점을 둔 채로 고르게 함
              onMouseDown={(event) => event.preventDefault()}
              className="fixed z-[3000] overflow-y-auto overscroll-contain rounded-lg border border-gray-300 bg-surface p-1 text-foreground shadow-lg dark:border-white/15"
            >
              {options.map((option, index) => {
                const checked = index === selectedIndex;
                return (
                  <div
                    key={option.value}
                    id={`${id}-${index}`}
                    role="option"
                    aria-selected={checked}
                    onMouseMove={() => index !== active && setActive(index)}
                    onClick={() => choose(index)}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-1.5 text-sm",
                      rowHeight,
                      index === active && "bg-surface-elevated",
                      checked && "bg-orange-50 font-bold text-orange-700 dark:bg-orange-400/10 dark:text-orange-300",
                      checked && index === active && "bg-orange-100 dark:bg-orange-400/20",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block break-words">{option.label}</span>
                      {option.description ? <span className="mt-0.5 block text-xs font-medium text-gray-600 dark:text-gray-400">{option.description}</span> : null}
                    </span>
                    {checked ? <Check aria-hidden="true" className="size-4 shrink-0" /> : null}
                  </div>
                );
              })}
            </div>,
            layer,
          )
        : null}
    </>
  );
}
