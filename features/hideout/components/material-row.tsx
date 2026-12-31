"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { ItemGridImage } from "@/components/shared/item-grid-image";
import { SearchMatch } from "@/components/shared/search-match";
import { cn } from "@/lib/utils/class-name";
import type { HideoutCopy } from "../copy";
import type { HideoutItem } from "../types";
import { focusRing } from "../ui";
import { CountStepper } from "./count-stepper";

/**
 * 재료 한 줄: 다 모음 표시 · 이름 · 가진 개수(아주 좁으면 이름 밑). detail 은 좁으면 아래 줄, 넓으면 이름 밑에.
 * 가진 개수는 어느 화면에서나 필요한 개수까지만. 더 가진 것은 숫자를 바꾸기 전까지 남아서 다른 시설에 쓰임
 */
export function MaterialRow({ id, item, total, owned, badge, note, detail, query = "", disabled, onChange, t }: {
  id?: string;
  item: HideoutItem;
  total: number;
  owned: number;
  badge?: ReactNode;
  note?: ReactNode;
  detail?: ReactNode;
  query?: string;
  disabled: boolean;
  onChange: (count: number) => void;
  t: HideoutCopy;
}) {
  const isComplete = owned >= total;
  const wide = detail ? "@md:row-span-2" : undefined;
  return (
    <li id={id} className={cn("@container scroll-mt-20 rounded-lg border px-2 py-2 target:ring-2 target:ring-orange-500", isComplete ? "border-emerald-300 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950/35" : "border-line bg-surface")}>
      <div className="grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 @md:gap-x-3 @md:gap-y-1">
        <button
          type="button"
          role="checkbox"
          aria-checked={isComplete}
          aria-label={t.fill(item.name)}
          title={t.fill(item.name)}
          disabled={disabled}
          onClick={() => onChange(isComplete ? 0 : total)}
          className={cn("grid size-7 shrink-0 place-items-center rounded-md border-2", focusRing, wide, isComplete ? "border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-400 dark:text-emerald-950" : "border-gray-400 hover:border-emerald-600 dark:border-gray-500 dark:hover:border-emerald-400")}
        >
          {isComplete && <Check size={18} strokeWidth={3} aria-hidden="true" />}
        </button>
        <span className={wide}><ItemGridImage item={item} className="h-14 w-14 @xs:w-16 @md:h-16 @md:w-20" /></span>
        <div className={cn("min-w-0 @max-[18.75rem]:col-span-2", detail && "@md:self-end")}>
          {/* 두 줄로 놓이는 목록에서는 옆 칸과 높이가 같도록 이름을 한 줄로. 전체 이름은 마우스를 올리면 보임 */}
          <p title={detail ? item.name : undefined} className={cn("text-sm leading-snug", detail && "@md:truncate")}>
            <Link href={`/item/info/${item.slug}`} className={cn("rounded font-bold wrap-anywhere underline-offset-2 hover:underline", badge && "mr-1.5", focusRing, detail && "@md:focus-visible:-outline-offset-2")}><SearchMatch text={item.name} query={query} /></Link>
            {badge}
          </p>
          {note && <p className="mt-0.5 text-xs text-gray-600 tabular-nums dark:text-gray-300">{note}</p>}
        </div>
        <span className={cn("@max-[18.75rem]:col-start-3", wide)}><CountStepper name={item.name} value={Math.min(owned, total)} total={total} max={total} disabled={disabled} onChange={onChange} t={t} /></span>
        {detail && <div className="col-span-full min-w-0 @md:col-span-1 @md:col-start-3 @md:self-start">{detail}</div>}
      </div>
    </li>
  );
}
