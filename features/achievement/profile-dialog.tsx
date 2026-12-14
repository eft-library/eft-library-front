"use client";

import { Download } from "lucide-react";
import { useRef, useState, type RefObject } from "react";
import type { Locale } from "@/i18n/config";
import { copy } from "./copy";
import { modes, parseProfile, type Mode, type Profile } from "./profile";

export const actionClass = "rounded-lg border border-line bg-surface px-3 py-2 text-sm font-bold hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50";

export function ModePicker({ locale, mode, onChange, name }: { locale: Locale; mode: Mode; onChange: (mode: Mode) => void; name: string }) {
  const t = copy[locale];
  return <fieldset className="inline-flex shrink-0 gap-0.5 rounded-lg border border-line bg-surface-elevated p-1">
    <legend className="sr-only">{t.mode}</legend>
    {modes.map((value, index) => <label key={value} className="cursor-pointer">
      <input className="peer sr-only" type="radio" name={name} checked={value === mode} onChange={() => onChange(value)} />
      <span className="block rounded px-2 py-1 text-xs font-medium hover:bg-surface peer-checked:bg-surface peer-checked:font-bold peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-accent">{["PVP", "PVE", t.season][index]}</span>
    </label>)}
  </fieldset>;
}

export function ProfileDialog({ dialog, locale, active, ids, profiles, onImport, onClose }: {
  dialog: RefObject<HTMLDialogElement | null>; locale: Locale; active: Mode; ids: Set<string>;
  profiles: Partial<Record<Mode, Profile>>; onImport: (mode: Mode, profile: Profile) => void; onClose: () => void;
}) {
  const t = copy[locale];
  const [mode, setMode] = useState(active);
  const [name, setName] = useState("");
  const [error, setError] = useState<keyof typeof t.errors>();
  const [preview, setPreview] = useState<{ profile: Profile; skipped: number }>();
  const [reading, setReading] = useState(false);
  const readVersion = useRef(0);
  const player = name.trim();
  const validName = /^(?:[a-zA-Z0-9_-]{3,15}|TarkovCitizen\d{1,10})$/.test(player);
  const modeLabel = ["PVP", "PVE", t.season][modes.indexOf(mode)];

  async function read(file?: File) {
    if (!file) return;
    const version = ++readVersion.current;
    setPreview(undefined);
    setError(undefined);
    setReading(false);
    if (file.size > 5 * 1024 * 1024) { setError("size"); return; }
    setReading(true);
    try {
      const result = parseProfile(JSON.parse(await file.text()), ids);
      if (version !== readVersion.current) return;
      if (result.error) setError(result.error);
      else setPreview(result);
    } catch {
      if (version === readVersion.current) setError("json");
    } finally {
      if (version === readVersion.current) setReading(false);
    }
  }

  return <dialog ref={dialog} onClose={onClose} aria-labelledby="achievement-import-title" className="fixed inset-0 m-auto max-h-[90dvh] w-[min(92vw,600px)] overflow-auto rounded-2xl border border-line bg-surface font-medium text-foreground shadow-xl backdrop:bg-black/60">
    <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-3">
      <h2 id="achievement-import-title" className="text-lg font-bold">{t.profile}</h2>
      <form method="dialog"><button className={actionClass}>{t.close}</button></form>
    </header>
    <div className="space-y-4 p-5">
      <ol className="ml-5 list-decimal space-y-4 text-sm">
        <li className="pl-1"><h3 className="mb-2 font-bold">{t.mode}</h3><ModePicker locale={locale} mode={mode} onChange={setMode} name="import-mode" /></li>
        <li className="pl-1"><label className="mb-2 block font-bold" htmlFor="achievement-nickname">{t.nickname}</label>
          <div className="flex flex-wrap items-center gap-2">
            <input id="achievement-nickname" value={name} maxLength={32} onChange={(event) => setName(event.target.value)} aria-invalid={!!player && !validName} className={`${actionClass} min-w-36 flex-1 font-medium`} />
            {validName ? <a href={`https://tarkov.dev/players/${mode}/${encodeURIComponent(player)}`} target="_blank" rel="noopener noreferrer" className={actionClass}>{t.open}</a>
              : <button type="button" disabled className={actionClass}>{t.open}</button>}
          </div>
          {player && !validName && <p className="mt-1 text-red-700 dark:text-red-300">{t.invalidName}</p>}
        </li>
        <li className="pl-1"><p>{t.saveProfile}</p><div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-line bg-surface-elevated p-3"><span>{player || t.nickname} · {modeLabel}</span><span title="Save profile"><Download aria-label="Save profile" size={18} /></span></div></li>
        <li className="pl-1">
          <label className="relative grid min-h-20 cursor-pointer place-items-center rounded-lg border-2 border-dashed border-line p-3 text-center font-semibold hover:bg-surface-elevated focus-within:outline-2 focus-within:outline-accent"
            onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); void read(event.dataTransfer.files[0]); }}>
            {t.file}
            <input type="file" accept=".json,application/json" className="sr-only" onChange={(event) => { void read(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} />
          </label>
          {error && <p role="alert" className="mt-2 text-red-700 dark:text-red-300">{t.errors[error]}</p>}
          {preview && <div className="mt-2 space-y-2 rounded-lg bg-surface-elevated p-3">
            <p className="font-bold">{[preview.profile.name, preview.profile.side.toUpperCase(), preview.profile.prestige !== null ? `${t.prestige} ${preview.profile.prestige}` : null].filter(Boolean).join(" · ")}</p>
            <p>{t.preview(Object.keys(preview.profile.done).length, modeLabel)}</p>
            {preview.skipped > 0 && <p>{t.skipped(preview.skipped)}</p>}
            {player && player.toLowerCase() !== preview.profile.name.toLowerCase() && <p>{t.mismatch}</p>}
            {profiles[mode] && <p>{t.replace}</p>}
            <button type="button" className={actionClass} disabled={reading} onClick={() => onImport(mode, preview.profile)}>{t.apply}</button>
          </div>}
        </li>
      </ol>
      <details className="text-sm"><summary className="cursor-pointer font-semibold">{t.help}</summary><ul className="mt-2 list-disc space-y-1 pl-5"><li>{t.invalidName}</li><li>{t.saveProfile}</li><li>{t.errors.json}</li><li>{t.errors.size}</li>{locale === "ko" && <><li>휴대폰에서 저장 아이콘이 안 보이면 가로 화면이나 데스크톱 사이트로 열어 보세요.</li><li>다른 모드의 파일을 받았다면 해당 모드를 선택하고 다시 불러오세요.</li></>}</ul></details>
      <p className="text-xs text-gray-600 dark:text-gray-400">{t.privacy}</p>
    </div>
  </dialog>;
}
