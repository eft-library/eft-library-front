"use client";

import Image from "next/image";
import Link from "next/link";
import { Award, Package } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { HorizontalAdBanner } from "@/components/shared/ad-banner";
import type { Locale } from "@/i18n/config";
import type { PrestigeCondition, PrestigeLevel, PrestigeMode } from "./api";
import { achievementNames, pveLevelIds } from "./pending-api-data";

const copy = {
  ko: {
    title: "프레스티지",
    summary: [["그대로 남음", ["프로필 통계", "업적", "아레나 ARP 레이팅 · 무기고 진행도"]], ["일부 남음", ["스킬 · 무기 숙련도 일부 (레벨별 %)", "아이템 이전 칸에 넣은 아이템"]], ["초기화", ["레벨 · 퀘스트 · 상인 평판", "은신처 · 창고 등 나머지 전부"]]],
    none: "없음", mode: "게임 모드", compareHint: "레벨 이름을 누르면 위에서 자세히 봅니다", achievement: "업적", coins: "타르코인", item: "아이템", ticket: "Ticket from Tarkov 획득",
    detail: "조건과 보상", conditions: "달성 조건", rewards: "보상", other: "그 밖의 보상",
    compare: "한눈에 비교", how: "프레스티지 하는 방법", empty: "프레스티지 정보를 불러올 수 없어요.",
    pve: "PvE 조건과 보상 데이터가 아직 제공되지 않아요.",
    tasks: "작전 과제", daily: "일일", weekly: "주간", rewardNote: { pvp: "PVP에서 받은 보상은 PVE에서도 쓸 수 있습니다.", pve: "일부 보상은 PVP에서도 쓸 수 있습니다." },
    steps: ["PMC 레벨, 퀘스트, 스토리 챕터, 스킬, 은신처, 루블 조건을 모두 채웁니다.", "이전 칸에 다음 캐릭터로 가져갈 아이템을 넣습니다. 레벨이 오를수록 칸이 늘어납니다.", "캐릭터가 초기화되면 스킬·숙련도 일부와 옮긴 아이템을 갖고 다시 시작합니다.", "인식표, 완장, 업적, 아이콘 등 해당 레벨의 영구 보상을 받습니다."],
    rows: ["PMC 레벨", "루블", "퀘스트", "스토리 챕터", "스킬 조건", "은신처", "스킬·무기 숙련도 유지", "아이템 이전 칸"],
  },
  en: {
    title: "Prestige",
    summary: [["Kept", ["Profile stats", "Achievements", "Arena ARP rating and armory progress"]], ["Partly kept", ["A share of skills and weapon mastery", "Items in the transfer window"]], ["Reset", ["Level, quests and trader standing", "Hideout, stash and other progress"]]],
    none: "None", mode: "Game mode", compareHint: "Select a level to see its details above", achievement: "Achievement", coins: "TarCoin", item: "Item", ticket: "Obtain Ticket from Tarkov",
    detail: "Requirements and rewards", conditions: "Requirements", rewards: "Rewards", other: "Other rewards",
    compare: "Compare all levels", how: "How to prestige", empty: "Prestige information could not be loaded.",
    pve: "PvE requirements and rewards are not available yet.",
    tasks: "Operational tasks", daily: "Daily", weekly: "Weekly", rewardNote: { pvp: "Rewards earned in PVP can also be used in PVE.", pve: "Some rewards can also be used in PVP." },
    steps: ["Meet the PMC level, quest, story, skill, hideout and Rouble requirements.", "Place the items you want to keep in the transfer window. It grows with each prestige level.", "Restart your character with the items you transferred and a share of your skills and mastery.", "Collect the permanent rewards for your level, such as dogtags, armbands, achievements and icons."],
    rows: ["PMC level", "Roubles", "Quests", "Story chapters", "Skills", "Hideout", "Skills and mastery kept", "Item transfer window"],
  },
  ja: {
    title: "プレステージ",
    summary: [["維持", ["プロフィール統計", "実績", "アリーナのARPと武器庫の進行度"]], ["一部維持", ["スキル・武器熟練度の一部", "転送枠に入れたアイテム"]], ["リセット", ["レベル・クエスト・商人信頼度", "隠れ家・スタッシュなど"]]],
    none: "なし", mode: "ゲームモード", compareHint: "レベル名を選択すると上の詳細に移動します", achievement: "実績", coins: "タルコイン", item: "アイテム", ticket: "Ticket from Tarkov を入手",
    detail: "条件と報酬", conditions: "達成条件", rewards: "報酬", other: "その他の報酬",
    compare: "一覧で比較", how: "プレステージの手順", empty: "プレステージ情報を読み込めませんでした。",
    pve: "PvEの条件と報酬はまだ取得できません。",
    tasks: "作戦タスク", daily: "デイリー", weekly: "ウィークリー", rewardNote: { pvp: "PVPで獲得した報酬はPVEでも使用できます。", pve: "一部の報酬はPVPでも使用できます。" },
    steps: ["PMCレベル、クエスト、ストーリー、スキル、隠れ家、ルーブルの条件を満たします。", "引き継ぐアイテムを転送枠に入れます。枠はレベルが上がると増えます。", "キャラクターをリセットすると、一部のスキル・熟練度と転送したアイテムを引き継いで再スタートします。", "ドッグタグ、腕章、実績、アイコンなど、レベルに応じた永続報酬を受け取ります。"],
    rows: ["PMCレベル", "ルーブル", "クエスト", "ストーリーチャプター", "スキル", "隠れ家", "スキル・武器熟練度維持", "アイテム転送枠"],
  },
} as const;

const panel = "rounded-xl border border-line bg-surface p-4 sm:p-6";
const summaryTone = ["bg-[#12b76a]", "bg-[#f79009]", "bg-[#f04438]"];
const focus = "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent";
const selectedTone = "border-amber-600 bg-amber-500/10 dark:border-amber-400";
const muted = "text-gray-600 dark:text-gray-400";
const linkClass = "underline decoration-dotted underline-offset-4 hover:text-orange-700 dark:hover:text-orange-300";
const ticketId = "67bdea8667098e658f064695";
const skills: Record<string, Partial<Record<Locale, string>>> = {
  Strength: { ko: "근력", ja: "筋力" },
  Endurance: { ko: "지구력", ja: "持久力" },
  Charisma: { ko: "카리스마", ja: "カリスマ" },
};

function skillName(skill: string, locale: Locale) {
  return skills[skill]?.[locale] ?? skill;
}

type Named = { name_ko: string | null; name_en: string | null; name_ja: string | null };

function name(value: Named, locale: Locale) {
  return value[`name_${locale}`] || value.name_en || value.name_ko || value.name_ja || "—";
}

function transferGrid(level: PrestigeLevel) {
  const grid = level.transfer_settings.find((setting) => setting.type === "item_grid");
  return grid?.grid_width && grid.grid_height ? { width: grid.grid_width, height: grid.grid_height } : null;
}

function retention(level: PrestigeLevel, locale: Locale): ReactNode {
  const format = new Intl.NumberFormat(locale, { style: "percent" });
  const rates = level.transfer_settings.filter((setting) => setting.type === "skill" && setting.transfer_rate !== null);
  const unique = new Set(rates.map(({ transfer_rate }) => transfer_rate));
  if (unique.size === 1) return format.format(rates[0].transfer_rate ?? 0);
  return rates.length ? lines(rates.map((setting) => `${name(setting, locale)} ${format.format(setting.transfer_rate ?? 0)}`)) : null;
}

function conditionContent(condition: PrestigeCondition, locale: Locale): ReactNode {
  const { task, station, items } = condition;
  if (task) {
    return task.normalized_name ? <Link className={linkClass} href={`/quest/detail/${task.normalized_name}`}>{name(task, locale)}</Link> : name(task, locale);
  }
  if (station) {
    const label = `${name(station, locale)} ${station.level}`;
    return station.normalized_name ? <Link className={linkClass} href={`/hideout/${station.normalized_name}`}>{label}</Link> : label;
  }
  if (condition.skill_name) return `${skillName(condition.skill_name, locale)} ${condition.skill_level ?? "—"}`;
  if (items.length) return `${items.map((item) => name(item, locale)).join(" · ")} ×${condition.count ?? "—"}`;
  return condition[`description_${locale}`] || condition.description_en || "—";
}

const conditionGroups = ["taskStatus", "story", "skill", "hideoutStation"] as const;

function lines(values: ReactNode[]) {
  return values.length ? values.map((value, index) => <span className="block" key={index}>{value}</span>) : null;
}

function compareValue(level: PrestigeLevel, index: number, locale: Locale): ReactNode {
  if (index === 0) return level.conditions.find((condition) => condition.type === "playerLevel")?.player_level;
  if (index === 1) {
    const count = level.conditions.find((condition) => condition.items.some((item) => item.normalized_name === "roubles"))?.count;
    return count == null ? null : `${new Intl.NumberFormat(locale).format(count)} ₽`;
  }
  if (index === 6) return retention(level, locale);
  if (index === 7) {
    const grid = transferGrid(level);
    return grid ? `${grid.width}×${grid.height}` : null;
  }
  if (index === 8) return level.rewards.items.find(({ item }) => item?.normalized_name === "tarcoin")?.quantity;
  const conditions = level.conditions.filter((condition) => condition.type === conditionGroups[index - 2]);
  const values = conditions.map((condition) => conditionContent(condition, locale));
  if (index === 3 && level.conditions.some((condition) => condition.items.some((item) => item.id === ticketId))) {
    values.push(copy[locale].ticket);
  }
  return lines(values);
}

export function PrestigePage({ levels, locale }: { levels: PrestigeLevel[] | null; locale: Locale }) {
  const t = copy[locale];
  const [selected, setSelected] = useState<number>();
  const [mode, setMode] = useState<PrestigeMode>("pvp");
  const [stuck, setStuck] = useState(false);
  const [hasMoreColumns, setHasMoreColumns] = useState(false);
  const detail = useRef<HTMLElement>(null);
  const comparison = useRef<HTMLElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  const tableScroll = useRef<HTMLDivElement>(null);
  const ordered = (levels ?? [])
    .filter((entry) => (entry.game_mode ?? (pveLevelIds.has(entry.id) ? "pve" : "pvp")) === mode)
    .sort((a, b) => a.prestige_level - b.prestige_level)
    .filter((entry, index, entries) => entries[index - 1]?.prestige_level !== entry.prestige_level);
  const level = ordered.find((entry) => entry.prestige_level === selected) ?? ordered[0];
  const rows = mode === "pve" ? [...t.rows, t.coins] : t.rows;
  const modeLabel = mode.toUpperCase();

  useEffect(() => {
    function sync() {
      const params = new URLSearchParams(window.location.search);
      setSelected(Number(params.get("lv")) || undefined);
      let saved: string | null = null;
      try { saved = localStorage.getItem("prestige-mode"); } catch {}
      const requested = params.get("mode");
      setMode(requested === "pvp" || requested === "pve" ? requested : saved === "pve" ? "pve" : "pvp");
    }
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const hasLevels = Boolean(level);
  useEffect(() => {
    const marker = sentinel.current;
    if (!marker) return;
    const observer = new IntersectionObserver(([entry]) => {
      setStuck(entry.boundingClientRect.bottom <= (entry.rootBounds?.top ?? 57));
    }, { rootMargin: "-57px 0px 0px" });
    observer.observe(marker);
    return () => observer.disconnect();
  }, [hasLevels]);

  useEffect(() => {
    const scroller = tableScroll.current;
    if (!scroller) return;
    function update() {
      if (scroller) setHasMoreColumns(scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 1);
    }
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    const resize = new ResizeObserver(update);
    resize.observe(scroller);
    if (scroller.firstElementChild) resize.observe(scroller.firstElementChild);
    return () => {
      resize.disconnect();
      scroller.removeEventListener("scroll", update);
    };
  }, [hasLevels, mode]);

  function updateUrl(nextMode: PrestigeMode, nextLevel: number | undefined) {
    const url = new URL(window.location.href);
    if (nextLevel !== undefined) url.searchParams.set("lv", String(nextLevel));
    url.searchParams.set("mode", nextMode);
    if (url.href !== window.location.href) window.history.replaceState(null, "", url);
  }

  function selectLevel(next: number, fromComparison = false) {
    setSelected(next);
    updateUrl(mode, next);
    const section = detail.current;
    if (!section) return;
    if (fromComparison) section.focus({ preventScroll: true });
    const { top, bottom } = section.getBoundingClientRect();
    if (fromComparison || bottom <= (bar.current?.getBoundingClientRect().bottom ?? 0) || top >= window.innerHeight) {
      section.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    }
  }

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const targets: Record<string, number> = {
      ArrowLeft: (index + ordered.length - 1) % ordered.length,
      ArrowRight: (index + 1) % ordered.length,
      Home: 0,
      End: ordered.length - 1,
    };
    const next = ordered[targets[event.key]];
    if (!next) return;
    event.preventDefault();
    selectLevel(next.prestige_level);
    document.getElementById(`prestige-tab-${next.prestige_level}`)?.focus({ preventScroll: true });
  }

  function selectMode(next: PrestigeMode) {
    if (next === mode) return;
    const section = comparison.current;
    const before = section?.getBoundingClientRect();
    const viewingComparison = before && before.top < window.innerHeight && before.bottom > (bar.current?.getBoundingClientRect().bottom ?? 0);
    setMode(next);
    try { localStorage.setItem("prestige-mode", next); } catch {}
    updateUrl(next, level?.prestige_level);
    if (viewingComparison && section) {
      requestAnimationFrame(() => {
        window.scrollBy({ top: section.getBoundingClientRect().top - before.top, behavior: "instant" });
      });
    }
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-[1280px] [overflow-anchor:none] px-4 py-6 min-[761px]:px-6">
      <header className={panel}>
        <h1 className="text-[32px] leading-tight font-extrabold">{t.title}</h1>
        <dl className="mt-4 grid divide-y divide-line border-t border-line min-[761px]:grid-cols-3 min-[761px]:divide-x min-[761px]:divide-y-0">
          {t.summary.map(([label, descriptions], index) => (
            <div key={label} className="py-3 text-sm leading-6 min-[761px]:px-4 min-[761px]:first:pl-0">
              <dt className="flex items-center gap-2 font-bold"><span aria-hidden="true" className={`size-2 rounded-full ${summaryTone[index]}`} />{label}</dt>
              <dd className={muted}>{descriptions.map((description) => <span className="block" key={description}>{description}</span>)}</dd>
            </div>
          ))}
        </dl>
      </header>
      <div ref={sentinel} aria-hidden="true" className="mt-3 h-px" />
      <nav ref={bar} aria-label={`${t.title} · ${t.mode}`} className={`sticky top-[57px] z-20 -mx-4 flex items-center justify-between gap-1 border-y border-line bg-surface px-2 py-2 min-[761px]:mx-0 min-[761px]:gap-3 min-[761px]:rounded-xl min-[761px]:border-x min-[761px]:px-3 ${stuck ? "shadow-md" : ""}`}>
        <div role="tablist" aria-label={t.title} className="flex min-w-0 flex-1 gap-0.5 min-[761px]:gap-1">
          {ordered.map((entry, index) => (
            <button key={entry.id} id={`prestige-tab-${entry.prestige_level}`} type="button" role="tab"
              aria-label={`${t.title} ${entry.prestige_level}`} aria-selected={entry === level} aria-controls="prestige-detail"
              tabIndex={entry === level ? 0 : -1} onClick={() => selectLevel(entry.prestige_level)} onKeyDown={(event) => onTabKey(event, index)}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center rounded-lg border px-0.5 py-1 text-xs font-semibold leading-none min-[761px]:flex-row min-[761px]:gap-1 min-[761px]:px-1 min-[761px]:leading-tight ${focus} ${entry === level ? selectedTone : "border-transparent hover:bg-surface-elevated"}`}>
              <span className="size-7 shrink-0 min-[761px]:size-9"><Emblem level={entry} size={36} /></span>
              <span><span className="hidden min-[761px]:inline">{t.title} </span>{entry.prestige_level}</span>
            </button>
          ))}
        </div>
        <fieldset className="flex shrink-0 gap-0.5 rounded-lg border border-line bg-surface-elevated p-0.5 text-xs uppercase">
          <legend className="sr-only">{t.mode}</legend>
          {(["pvp", "pve"] as const).map((value) => (
            <label key={value} className="cursor-pointer">
              <input type="radio" name="prestige-mode" value={value} checked={mode === value} onChange={() => selectMode(value)} className="peer sr-only" />
              <span className={`block rounded-md px-1.5 py-2 font-medium peer-checked:bg-surface peer-checked:font-bold peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-accent hover:text-foreground min-[761px]:px-3 ${mode === value ? "text-foreground" : muted}`}>{value}</span>
            </label>
          ))}
        </fieldset>
      </nav>
      {!level ? <p role="status" className={`${panel} mt-4`}>{mode === "pve" && levels?.length ? t.pve : t.empty}</p> : <>
        <section id="prestige-detail" ref={detail} role="tabpanel" aria-labelledby={`prestige-tab-${level.prestige_level}`} tabIndex={0} className={`mt-5 scroll-mt-32 space-y-4 rounded-lg ${focus}`}>
          <div className="flex items-center gap-3">
            <Emblem level={level} size={64} />
            <div><h2 className="text-2xl font-extrabold">{t.title} {level.prestige_level}</h2><p className={`text-sm ${muted}`}>{modeLabel} {t.detail}</p></div>
          </div>
          <div className="grid min-w-0 items-start gap-4 min-[1001px]:grid-cols-[360px_minmax(0,1fr)]">
            <section className={panel}>
              <h3 className="mb-3 font-bold">{t.conditions}</h3>
              <dl className="divide-y divide-line text-sm font-medium">
                {rows.slice(0, 6).map((label, index) => (
                  <div key={label} className="grid grid-cols-[88px_minmax(0,1fr)] gap-2 py-2">
                    <dt className={muted}>{label}</dt>
                    <dd className="space-y-1 tabular-nums">{compareValue(level, index, locale) ?? <span className={muted}>{t.none}</span>}</dd>
                  </div>
                ))}
                {level.conditions.filter((row) => row.type !== "playerLevel" && !conditionGroups.some((group) => group === row.type) && !row.items.some((item) => item.normalized_name === "roubles" || item.id === ticketId)).map((row) => (
                  <div key={row.id} className="grid grid-cols-[88px_minmax(0,1fr)] gap-2 py-2">
                    <dt className={muted}>{t.item}</dt><dd>{conditionContent(row, locale)}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <PrestigeRewards level={level} locale={locale} mode={mode} />
          </div>
        </section>
        <HorizontalAdBanner placement="content" height="var(--prestige-ad-height)" className="h-(--prestige-ad-height) [--prestige-ad-height:100px] min-[761px]:[--prestige-ad-height:250px]" />
        <section ref={comparison} aria-labelledby="prestige-compare-title" className={`${panel} relative mt-6 min-w-0 scroll-mt-32`}>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="prestige-compare-title" className="text-xl font-extrabold sm:text-2xl">{t.compare}</h2>
            <p className={`text-xs ${muted}`}>{modeLabel} · {t.compareHint}</p>
          </div>
          <div className="relative">
            <div ref={tableScroll} role="region" aria-labelledby="prestige-compare-title" tabIndex={0} className={`overflow-x-auto rounded-md ${focus}`}>
              <table className="w-full min-w-[840px] border-separate border-spacing-0 text-center text-sm">
                <thead><tr><th scope="col" className="sticky left-0 z-10 bg-surface p-2">{modeLabel}</th>
                  {ordered.map((entry) => (
                    <th key={entry.id} scope="col" className={`p-1 ${entry === level ? "bg-amber-500/10" : ""}`}>
                      <button type="button" onClick={() => selectLevel(entry.prestige_level, true)} aria-pressed={entry === level} className={`mx-auto grid justify-items-center gap-1 rounded-md px-1 py-1 hover:bg-surface-elevated ${focus}`}>
                        <Emblem level={entry} size={32} />{t.title} {entry.prestige_level}
                      </button>
                    </th>
                  ))}
                </tr></thead>
                <tbody>{rows.map((label, index) => (
                  <tr key={label}>
                    <th scope="row" className={`sticky left-0 z-10 w-24 border-t border-line bg-surface px-2 py-2 align-top font-medium ${muted}`}>{label}</th>
                    {ordered.map((entry) => (
                      <td key={entry.id} className={`space-y-1 whitespace-nowrap border-t border-line px-2 py-2 align-top tabular-nums ${index < 2 || index > 5 ? "font-semibold" : "font-medium"} ${entry === level ? "bg-amber-500/10" : ""}`}>
                        {compareValue(entry, index, locale) ?? <span className={muted}>—</span>}
                      </td>
                    ))}
                  </tr>
                ))}</tbody>
              </table>
            </div>
            {hasMoreColumns && <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 z-10 w-4 bg-linear-to-l from-black/15 to-transparent dark:from-black/50" />}
          </div>
        </section>
      </>}
      <section className={`${panel} mt-6 scroll-mt-32`}>
        <h2 className="text-xl font-extrabold">{t.how}</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
          {t.steps.map((step) => <li key={step}>{step}</li>)}
        </ol>
      </section>
    </main>
  );
}

function Emblem({ level, size }: { level: PrestigeLevel; size: number }) {
  const image = (size >= 64 ? level.image_link : level.icon_link) ?? level.image_link;
  return image ? <Image src={image} alt="" width={size} height={size} className="aspect-square max-w-full object-contain" /> : <Award aria-hidden="true" size={size} />;
}

// Known stale labels returned by V3 and their replacements from the work order.
const customizationCorrections: Record<string, Partial<Record<Locale, readonly [string, string]>>> = {
  Body: { en: ["", "Top"] },
  Head: { ko: ["캐릭터 외모", "캐릭터 외형"] },
  Voice: { ko: ["캐릭터 목소리", "캐릭터 음성"] },
  Stub: {
    ko: ["Prestige icon", "프로필 아이콘"],
    en: ["Prestige icon", "Profile icon"],
    ja: ["プレステージアイコン", "プロフィールアイコン"],
  },
  Floor: { ko: ["Floor", "은신처 바닥"], en: ["Floor", "Hideout floor"] },
  Wall: { ko: ["Walls", "은신처 벽"], en: ["Walls", "Hideout walls"] },
  Ceiling: { ko: ["Ceiling", "은신처 천장"], en: ["Ceiling", "Hideout ceiling"] },
  ShootingRangeMark: { ko: ["Targets", "사격장 표적"], en: ["Targets", "Shooting range target"] },
  MannequinPose: { ko: ["마네킹 자세", "마네킹 포즈"] },
  Gestures: { ko: ["제스쳐", "제스처"] },
  EnvironmentUI: { ko: ["메인 메뉴 바탕화면", "메인 메뉴 배경"] },
};

function customizationLabel(item: PrestigeLevel["rewards"]["customizations"][number], locale: Locale) {
  const label = item[`customization_type_name_${locale}`]?.trim();
  const correction = customizationCorrections[item.customization_type ?? ""]?.[locale];
  if (correction && (!label || label === correction[0] || label === item.customization_type)) return correction[1];
  return label || item.customization_type_name_en || copy[locale].item;
}

function PrestigeRewards({ level, locale, mode }: { level: PrestigeLevel; locale: Locale; mode: PrestigeMode }) {
  const t = copy[locale];
  const grid = transferGrid(level);
  const items = level.rewards.items.flatMap(({ item, quantity }) => item ? [{
    id: item.id, image: item.image, label: name(item, locale) + (quantity > 1 ? ` ×${quantity}` : ""), kind: item.normalized_name === "tarcoin" ? t.coins : t.item,
  }] : []);
  const customizations = level.rewards.customizations.map((item) => ({
    id: item.id,
    image: item.image_link ?? item.items.find((related) => related.image)?.image ?? null,
    label: name(item, locale),
    kind: customizationLabel(item, locale),
    note: item.customization_type === "DogTags" ? "BEAR · USEC" : null,
  }));
  const rewards = [...items.map((item) => ({ ...item, note: null })), ...customizations];
  const hasTaskFields = level.extra_daily_tasks !== undefined || level.extra_weekly_tasks !== undefined;
  const legacyTaskBonus = !hasTaskFields && level.prestige_level === 2 ? 1 : 0;
  const daily = level.extra_daily_tasks ?? legacyTaskBonus;
  const weekly = level.extra_weekly_tasks ?? legacyTaskBonus;
  const taskBonus = [
    daily > 0 ? `${t.daily} +${daily}` : null,
    weekly > 0 ? `${t.weekly} +${weekly}` : null,
  ].filter(Boolean).join(" · ");
  if (taskBonus) {
    rewards.push({ id: "operational-tasks", image: null, label: taskBonus, kind: t.tasks, note: null });
  }
  const charisma = level.rewards.skills.find((skill) => skill.skill_name === "Charisma");
  const achievement = level[`achievement_${locale}`] || level.achievement_en || level.achievement_ko || level.achievement_ja || achievementNames[level.prestige_level - 1];
  return <section className={panel}>
    <h3 className="font-bold">{t.rewards}</h3>
    <p className={`mb-3 text-xs ${muted}`}>{t.rewardNote[mode]}</p>
    <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
      <div className="rounded-lg bg-surface-elevated p-3"><p className="text-xl font-black text-amber-800 dark:text-amber-300">{retention(level, locale) ?? "—"}</p><p className="text-xs">{t.rows[6]}</p></div>
      <div className="rounded-lg bg-surface-elevated p-3"><p className="text-xl font-black text-amber-800 dark:text-amber-300">{grid ? `${grid.width}×${grid.height}` : "—"}</p><p className="text-xs">{t.rows[7]}</p>
        {grid && <div aria-hidden="true" className="mt-2 grid max-w-24 gap-0.5" style={{ gridTemplateColumns: `repeat(${grid.width}, minmax(0, 1fr))` }}>
          {Array.from({ length: grid.width * grid.height }, (_, index) => <span key={index} className="aspect-square rounded-xs bg-amber-500/80" />)}
        </div>}
      </div>
      <div className="rounded-lg bg-surface-elevated p-3"><p className="text-xl font-black text-amber-800 dark:text-amber-300">{charisma ? `+${charisma.skill_level}` : "—"}</p><p className="text-xs">{skillName("Charisma", locale)}</p></div>
      <div className="rounded-lg bg-surface-elevated p-3"><p className="text-sm font-bold text-amber-800 dark:text-amber-300">{achievement ?? "—"}</p><p className="text-xs">{t.achievement}</p></div>
    </div>
    <div className="grid grid-cols-2 gap-2 min-[561px]:grid-cols-3 min-[1181px]:grid-cols-4">
      {rewards.map((reward) => reward.image && <article key={reward.id} className="rounded-lg border border-line p-2">
        <RewardImage src={reward.image} />
        <p className="mt-2 break-words text-xs font-semibold">{reward.label}</p>
        {reward.kind && <p className="text-xs text-gray-600 dark:text-gray-400">{reward.kind}{reward.note && ` · ${reward.note}`}</p>}
      </article>)}
    </div>
    {rewards.some((reward) => !reward.image) && <div className="mt-4">
      <h4 className="mb-2 text-sm font-bold">{t.other}</h4>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {rewards.filter((reward) => !reward.image).map((reward) => <li key={reward.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-center gap-2 rounded-lg bg-surface-elevated p-2 text-xs"><span className={muted}>{reward.kind || t.item}</span><span className="font-medium">{reward.label}</span></li>)}
      </ul>
    </div>}
  </section>;
}

function RewardImage({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  return <div className="relative grid aspect-[5/4] place-items-center rounded-md bg-surface-elevated">
    {failed ? <Package aria-hidden="true" className="size-7 text-gray-500 dark:text-gray-400" /> :
      <Image src={src} alt="" fill sizes="(max-width: 640px) 45vw, 160px" className="object-contain p-2" onError={() => setFailed(true)} />}
  </div>;
}
