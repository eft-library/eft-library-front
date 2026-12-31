"use client";

import { Check } from "lucide-react";

import { cn } from "@/lib/utils/class-name";
import type { HideoutCopy } from "../copy";
import { getBuiltLevel, isStartingLevel } from "../progress";
import type { HideoutStation } from "../types";
import { card, muted, primaryButton } from "../ui";
import { StationIcon } from "./station-icon";

/** 처음 쓰는 사람이 지금 은신처 상태를 한 화면에서 맞추는 곳. 시설마다 레벨을 한 번만 누르면 됨 */
export function LevelEditor({ stations, built, disabled, onChange, onClose, t }: {
  stations: HideoutStation[];
  built: ReadonlySet<string>;
  disabled: boolean;
  onChange: (slug: string, level: number) => void;
  onClose: () => void;
  t: HideoutCopy;
}) {
  return (
    <section aria-label={t.edit} className={cn(card, "p-4 sm:p-5")}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold">{t.edit}</h2>
          <p className={cn("mt-0.5 text-sm", muted)}>{t.editHint}</p>
        </div>
        <button type="button" onClick={onClose} className={primaryButton}><Check size={18} aria-hidden="true" />{t.editDone}</button>
      </div>
      <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {stations.map((station) => {
          const current = getBuiltLevel(station, built);
          const choices = station.levels.map(({ level }) => level);
          if (!isStartingLevel(station.levels[0])) choices.unshift(0);
          return (
            <li key={station.id}>
              <fieldset disabled={disabled} className="flex min-h-14 items-center gap-2.5 rounded-lg border border-line px-3 py-2">
                <StationIcon id={station.id} size={40} className={current ? "text-orange-600 dark:text-orange-300" : "text-gray-400 dark:text-gray-500"} />
                <legend className="sr-only">{station.name}</legend>
                <span aria-hidden="true" className="min-w-0 flex-1 text-sm leading-tight font-bold">{station.name}</span>
                <span className="flex shrink-0 gap-0.5 rounded-lg bg-surface-elevated p-0.5">
                  {choices.map((level) => (
                    <label key={level} className="cursor-pointer">
                      <input type="radio" name={`level-${station.slug}`} aria-label={level ? t.level(level) : t.notBuilt} checked={level === current} onChange={() => onChange(station.slug, level)} className="peer sr-only" />
                      <span className={cn("grid h-8 w-8 place-items-center rounded-md text-sm font-semibold tabular-nums peer-checked:font-extrabold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-accent hover:bg-surface", level ? "peer-checked:bg-orange-700 peer-checked:text-white dark:peer-checked:bg-orange-300 dark:peer-checked:text-orange-950" : "peer-checked:bg-surface peer-checked:shadow-sm")}>{level}</span>
                    </label>
                  ))}
                </span>
              </fieldset>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
