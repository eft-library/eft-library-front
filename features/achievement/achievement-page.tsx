"use client";

import { ClearFilterButton } from "@/components/shared/clear-filter-button";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useListSearchQuery } from "@/hooks/use-list-search-query";
import { replaceQueryParams } from "@/lib/utils/replace-query-params";
import { Check, ChevronLeft, ChevronRight, Eye, EyeOff, Gift, Search, X } from "lucide-react";
import { useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from "react";
import { HorizontalAdBanner } from "@/components/shared/ad-banner";
import type { Locale } from "@/i18n/config";
import type { Achievement } from "./api";
import { copy, faq, rarities, sorts, topics } from "./copy";
import { initialProgress, modes, readProgress, storageKey, type Mode, type Profile, type Progress } from "./profile";
import { actionClass, ModePicker, ProfileDialog } from "./profile-dialog";

type Topic = (typeof topics)[number];
type Filters = { topic: "all" | Topic; rarity: "all" | (typeof rarities)[number]; sort: (typeof sorts)[number]; q: string; rewards: boolean; incomplete: boolean };
const defaults: Filters = { topic: "all", rarity: "all", sort: "topic", q: "", rewards: false, incomplete: false };
const cardBase = "rounded-xl border border-line bg-surface p-4 sm:p-5";
// 광고 아래 여백: 부모 space-y-5 가 주는 아래 여백(20px)을 my-0! 이 지워서 광고가 고르기 바·제목에 붙었음 → 아래만 20px 되살림 (안 채워진 광고는 hidden 이라 빈 자리 없음)
const adClass = "my-7!";
// 희귀도 색 점 (일반·희귀·전설·시즌) — 숫자 칸·희귀도 고르기·카드 태그 공통
const rarityDot = ["bg-gray-500 dark:bg-gray-400", "bg-blue-600 dark:bg-blue-400", "bg-amber-700 dark:bg-amber-400", "bg-emerald-700 dark:bg-emerald-400"];
const rarityText = ["text-gray-600 dark:text-gray-300", "text-blue-700 dark:text-blue-300", "text-amber-800 dark:text-amber-300", "text-emerald-800 dark:text-emerald-300"];
// 제목 아래 숫자 칸: 전체·일반·희귀·전설·시즌·히든 순서, 연한 색 타일 (보기만, 누르는 기능 없음)
const statTile = [
  "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-500/30 dark:bg-slate-500/10 dark:text-slate-300",
  "border-gray-200 bg-gray-50 text-gray-600 dark:border-gray-500/30 dark:bg-gray-500/10 dark:text-gray-300",
  "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300",
  "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
  "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300",
];
function RarityDot({ rarity }: { rarity: number }) {
  return rarity >= 0 ? <span aria-hidden="true" className={`inline-block size-2 shrink-0 rounded-full ${rarityDot[rarity]}`} /> : null;
}

function localized<T>(locale: Locale, en: T, ko: T, ja: T) {
  return [{ en, ko, ja }[locale], en, ko, ja]
    .find((value) => Array.isArray(value) ? value.length > 0 : Boolean(value));
}

function topicOf(item: Achievement): Topic {
  return topics.find((topic) => topic === item.topic) ?? "other";
}

function safeLink(value: string | null) {
  if (!value) return null;
  if (value.startsWith("/") && !/^\/[/\\]/.test(value)) return value;
  try { return new URL(value).protocol === "https:" ? value : null; } catch { return null; }
}

function RichLine({ line }: { line: string }) {
  return line.split(/(\[[^\]]+\]\(https:\/\/[^\s)]+\))/g).map((part, index) => {
    const match = part.match(/^\[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/);
    const href = match && safeLink(match[2]);
    return href && match ? <a className="underline underline-offset-2" key={index} href={href}>{match[1]}</a> : part;
  });
}

function readFilters(params: Pick<URLSearchParams, "get">, q: string): Filters {
  return {
    topic: topics.find((value) => value === params.get("topic")) ?? "all",
    rarity: rarities.find((value) => value === params.get("rarity")) ?? "all",
    sort: sorts.find((value) => value === params.get("sort")) ?? "topic",
    q,
    rewards: params.get("rewards") === "1",
    incomplete: params.get("incomplete") === "1",
  };
}

function matches(item: Achievement, filters: Filters, completed: Set<string>) {
  return (filters.topic === "all" || filters.topic === topicOf(item))
    && (filters.rarity === "all" || filters.rarity === item.normalized_rarity)
    && (!filters.rewards || !!localized("en", item.rewards_en, item.rewards_ko, item.rewards_ja))
    && (!filters.incomplete || !completed.has(item.id))
    && (!filters.q.trim() || [item.name_ko, item.name_en, item.name_ja, item.normalized_name].some((field) => field?.toLowerCase().includes(filters.q.trim().toLowerCase())));
}

export function AchievementPage({ achievements, locale }: { achievements: Achievement[] | null; locale: Locale }) {
  if (!achievements) return <main className="mx-auto max-w-7xl px-4 py-8 font-medium"><h1 className="mb-4 text-3xl font-black">{copy[locale].title}</h1><p role="status">{copy[locale].unavailable}</p></main>;
  return <AchievementList achievements={achievements} locale={locale} />;
}

function AchievementList({ achievements, locale }: { achievements: Achievement[]; locale: Locale }) {
  const t = copy[locale];
  const params = useSearchParams();
  const [query, , , commitQuery] = useListSearchQuery({
    maxLength: 120,
    write: (values) => replaceQueryParams(values, { clearHash: true }),
  });
  const filters = readFilters(params, query);
  const [progress, setProgress] = useState<Progress>(initialProgress);
  const [ready, setReady] = useState(false);
  const [mobileFilters, setMobileFilters] = useState(false);
  const [notice, setNotice] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [anchor, setAnchor] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const ids = useMemo(() => new Set(achievements.map(({ id }) => id)), [achievements]);
  const profile = progress.profiles[progress.active];
  const manual = progress.manual[progress.active] ?? [];
  const completed = new Set([...Object.keys(profile?.done ?? {}), ...manual]);
  const formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });

  useEffect(() => {
    function sync() {
      let hash = "";
      try { hash = decodeURIComponent(location.hash.slice(1)); } catch {}
      setAnchor(hash);
    }
    sync();
    try { setProgress(readProgress(JSON.parse(localStorage.getItem(storageKey) ?? "null"), ids)); } catch {}
    setReady(true);
    addEventListener("hashchange", sync);
    addEventListener("popstate", sync);
    return () => { removeEventListener("hashchange", sync); removeEventListener("popstate", sync); };
  }, [ids]);

  function writeFilters(changes: Partial<Filters>, preserveHash = false) {
    const next = { ...filters, ...changes };
    commitQuery(next.q, {
      topic: next.topic === defaults.topic ? null : next.topic,
      rarity: next.rarity === defaults.rarity ? null : next.rarity,
      sort: next.sort === defaults.sort ? null : next.sort,
      rewards: next.rewards ? "1" : null,
      incomplete: next.incomplete ? "1" : null,
    }, preserveHash ? replaceQueryParams : undefined);
  }

  const anchorCard = anchor ? achievements.find((item) => item.anchor_slug === anchor) : undefined;
  const anchorVisible = !!anchorCard && matches(anchorCard, filters, completed);
  const revealAnchor = useEffectEvent(() => {
    writeFilters({ ...defaults, sort: filters.sort }, true);
  });

  useEffect(() => {
    if (!ready || !anchorCard) return;
    if (!anchorVisible) {
      revealAnchor();
      return;
    }

    const frame = requestAnimationFrame(() => {
      document.getElementById(anchorCard.anchor_slug)?.scrollIntoView({ block: "start" });
      setAnchor("");
    });
    return () => cancelAnimationFrame(frame);
  }, [anchorCard, anchorVisible, ready]);

  useEffect(() => {
    if (dialogOpen && dialog.current) dialog.current.showModal();
  }, [dialogOpen]);

  function updateProgress(next: Progress) {
    setProgress(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); return true; }
    catch { setNotice(t.storageError); return false; }
  }

  function toggle(id: string) {
    setNotice("");
    updateProgress({ ...progress, manual: { ...progress.manual,
      [progress.active]: manual.includes(id) ? manual.filter((value) => value !== id) : [...manual, id] } });
  }

  function openImport() {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDialogOpen(true);
  }

  function closeImport() {
    setDialogOpen(false);
    opener.current?.focus({ preventScroll: true });
  }

  function importProfile(mode: Mode, next: Profile) {
    const saved = updateProgress({ ...progress, active: mode, profiles: { ...progress.profiles, [mode]: next } });
    dialog.current?.close();
    window.scrollTo({ top: 0, behavior: "instant" });
    if (saved) setNotice(`${next.name} · ${t.preview(Object.keys(next.done).length, ["PVP", "PVE", t.season][modes.indexOf(mode)])}`);
  }

  const filtered = achievements.filter((item) => matches(item, filters, completed)).sort((a, b) => {
    const grouped = topics.indexOf(topicOf(a)) - topics.indexOf(topicOf(b)) || (a.sort_order ?? Infinity) - (b.sort_order ?? Infinity);
    const name = () => (localized(locale, a.name_en, a.name_ko, a.name_ja) ?? "").localeCompare(localized(locale, b.name_en, b.name_ko, b.name_ja) ?? "", locale);
    const rate = (item: Achievement) => item.players_completed_percent || 0;
    const recent = (item: Achievement) => profile?.done[item.id] ?? (completed.has(item.id) ? 0 : -1);
    switch (filters.sort) {
      case "completion-asc": return rate(a) - rate(b) || name();
      case "completion-desc": return rate(b) - rate(a) || name();
      case "name": return name();
      case "recent": return recent(b) - recent(a) || name();
      default: return grouped || name();
    }
  });
  const visibleTopics = topics.filter((topic) => topic !== "other" || achievements.some((item) => topicOf(item) === topic));
  const groups = visibleTopics.map((topic) => ({ topic, items: filtered.filter((item) => topicOf(item) === topic) })).filter((group) => group.items.length);
  const stats = [achievements.length, ...rarities.map((rarity) => achievements.filter((item) => item.normalized_rarity === rarity).length), achievements.filter((item) => item.hidden).length];
  const applied: { key: string; label: string; dot?: number; clear: () => void }[] = [
    ...(filters.q.trim() ? [{ key: "q", label: `“${filters.q.trim()}”`, clear: () => writeFilters({ q: "" }) }] : []),
    ...(filters.topic !== "all" ? [{ key: "topic", label: t.categories[topics.indexOf(filters.topic)], clear: () => writeFilters({ topic: "all" }) }] : []),
    ...(filters.rarity !== "all" ? [{ key: "rarity", label: t.rarityLabels[rarities.indexOf(filters.rarity)], dot: rarities.indexOf(filters.rarity), clear: () => writeFilters({ rarity: "all" }) }] : []),
    ...(filters.rewards ? [{ key: "rewards", label: t.rewardsOnly, clear: () => writeFilters({ rewards: false }) }] : []),
    ...(filters.incomplete ? [{ key: "incomplete", label: t.completedLabel, clear: () => writeFilters({ incomplete: false }) }] : []),
  ];
  const renderCards = (items: Achievement[]) => <div className="grid gap-3 md:grid-cols-2">{items.map((item) => <AchievementCard key={item.id} item={item} locale={locale} checked={completed.has(item.id)} timestamp={profile?.done[item.id]} date={date} formatter={formatter} toggle={() => toggle(item.id)} ready={ready} />)}</div>;

  return <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 font-medium sm:px-6">
    <header className={cardBase}>
      <h1 className="mb-4 text-3xl font-black">{t.title}</h1>
      <dl className="grid grid-cols-3 gap-2 sm:grid-cols-6">{[t.all, ...t.rarityLabels, t.hidden].map((label, index) => <div key={label} className={`rounded-lg border px-3.5 py-3 ${statTile[index]}`}><dt className="flex items-center gap-1.5 text-sm font-bold">{index >= 1 && index <= 4 && <RarityDot rarity={index - 1} />}{label}</dt><dd className="text-xl font-extrabold tracking-tight text-gray-900 tabular-nums sm:text-2xl dark:text-white">{stats[index]}</dd></div>)}</dl>
      <section className="mt-5 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-1 font-bold">{t.mine}</h2>
          <ModePicker locale={locale} mode={progress.active} onChange={(active) => { setNotice(""); updateProgress({ ...progress, active }); }} name="achievement-mode" />
          <button type="button" className={actionClass} onClick={openImport}>{profile ? t.reimport : t.import}</button>
          {(profile || manual.length > 0) && <button type="button" className={actionClass} onClick={() => {
            if (!window.confirm(t.confirm)) return;
            setNotice("");
            updateProgress({ ...progress, profiles: { ...progress.profiles, [progress.active]: undefined }, manual: { ...progress.manual, [progress.active]: [] } });
          }}>{t.disconnect}</button>}
        </div>
        <p className="text-sm text-gray-600 dark:text-gray-300">{profile ? [profile.name, profile.side.toUpperCase(), profile.prestige !== null ? `${t.prestige} ${profile.prestige}` : "", `${date.format(profile.at)} ${t.imported}`, manual.length ? `${t.manual} ${manual.length}` : ""].filter(Boolean).join(" · ") : t.noProfile}</p>
        <div className="flex items-center gap-3 text-sm font-bold"><div role="progressbar" aria-label={t.achieved} aria-valuemin={0} aria-valuemax={Math.max(1, achievements.length)} aria-valuenow={completed.size} className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-gray-200 dark:bg-white/10"><div className="h-full rounded-full bg-emerald-500 motion-safe:transition-[width] motion-safe:duration-300 dark:bg-emerald-400" style={{ width: `${achievements.length ? (completed.size / achievements.length) * 100 : 0}%` }} /></div>{t.achieved} {completed.size}/{achievements.length}</div>
        {notice && <p role="status" className="text-sm">{notice}</p>}
      </section>
    </header>
    <HorizontalAdBanner className={adClass} />
    <div className="sticky top-[57px] z-20 space-y-2 rounded-xl border border-line bg-surface px-3 py-2 shadow-sm">
      <div className="flex gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-line px-2 focus-within:outline-2 focus-within:outline-accent"><Search size={16} aria-hidden="true" /><input aria-label={t.search} placeholder={t.search} value={filters.q} maxLength={120} onChange={(event) => writeFilters({ q: event.target.value })} className="w-full py-2 text-sm outline-none" /></label>
        <button type="button" aria-expanded={mobileFilters} aria-controls="achievement-filters" className={`${actionClass} md:hidden`} onClick={() => setMobileFilters(!mobileFilters)}>{t.filters}</button>
      </div>
      <TopicTabs locale={locale} selected={filters.topic} options={["all", ...visibleTopics]} choose={(topic) => writeFilters({ topic })} count={(topic) => topic === "all" ? achievements.length : achievements.filter((item) => topicOf(item) === topic).length} />
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-2">
        <div id="achievement-filters" className={`flex-wrap items-center gap-2 ${mobileFilters ? "flex" : "hidden"} md:flex`}>
        <fieldset className="flex flex-wrap gap-1 rounded-lg bg-surface-elevated p-1"><legend className="sr-only">{t.rarity}</legend>
          {(["all", ...rarities] as const).map((rarity, index) => <label key={rarity} className="cursor-pointer">
            <input type="radio" name="achievement-rarity" className="peer sr-only" checked={rarity === filters.rarity} onChange={() => writeFilters({ rarity })} />
            <span className="flex items-center gap-1.5 rounded px-2 py-1 text-xs hover:bg-surface peer-checked:bg-surface peer-checked:font-bold peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-accent"><RarityDot rarity={index - 1} />{[t.all, ...t.rarityLabels][index]}</span>
          </label>)}
        </fieldset>
        {/* 거르기 버튼 2개: 희귀도 고르기와 같은 회색 묶음, 켜면 흰 칸 + 주황 글자 (보상 = 선물 상자, 남은 업적 = 눈 → 감은 눈) */}
        <div className="flex gap-1 rounded-lg bg-surface-elevated p-1">
          {([
            { on: filters.rewards, label: t.rewardsOnly, hint: t.rewardsOnly, icon: <Gift size={14} aria-hidden="true" />, toggle: () => writeFilters({ rewards: !filters.rewards }) },
            { on: filters.incomplete, label: t.completedLabel, hint: t.incomplete, icon: filters.incomplete ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />, toggle: () => writeFilters({ incomplete: !filters.incomplete }) },
          ]).map(({ on, label, hint, icon, toggle }) => <button key={label} type="button" title={hint} aria-pressed={on} onClick={toggle}
            className={`inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-accent ${on ? "bg-surface font-bold text-orange-700 shadow-sm dark:text-orange-300" : "hover:bg-surface"}`}>
            {icon}{label}
          </button>)}
        </div>
        </div>
        <div className="flex w-full flex-wrap items-center justify-end gap-x-3 gap-y-1 md:ml-auto md:w-auto">
          <p aria-live="polite" className="text-sm text-gray-600 dark:text-gray-300"><span className="tabular-nums">{filtered.length}</span>{t.results} · {t.achieved} <span className="tabular-nums">{completed.size}/{achievements.length}</span></p>
          <div className={mobileFilters ? "block" : "hidden md:block"}><SortMenu locale={locale} selected={filters.sort} choose={(sort) => writeFilters({ sort })} /></div>
        </div>
      </div>
      {/* 적용 중인 조건: 켠 조건을 한 줄로 모아 하나씩 끄기 + 모두 지우기 (정렬은 조건이 아니라 그대로 둠) */}
      {applied.length > 0 && <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1.5 text-[13px] dark:border-orange-500/30 dark:bg-orange-500/10">
        <span className="mr-0.5 font-bold text-orange-800 dark:text-orange-200">{t.applied}</span>
        {applied.map(({ key, label, dot, clear }) => <button key={key} type="button" onClick={clear} aria-label={`${label} ${t.reset}`}
          className="inline-flex min-w-0 max-w-full items-center gap-1 rounded-md border border-orange-300 bg-white py-0.5 pr-1.5 pl-2 font-bold text-orange-900 hover:border-orange-500 focus-visible:outline-2 focus-visible:outline-accent dark:border-orange-500/40 dark:bg-transparent dark:text-orange-100">
          {dot !== undefined && <RarityDot rarity={dot} />}<span className="min-w-0 break-all">{label}</span><X size={12} strokeWidth={3} aria-hidden="true" className="shrink-0 text-orange-700 dark:text-orange-300" />
        </button>)}
        <button type="button" onClick={() => writeFilters({ ...defaults, sort: filters.sort })} className="ml-auto rounded px-1 font-extrabold text-orange-700 underline underline-offset-2 hover:text-orange-900 focus-visible:outline-2 focus-visible:outline-accent dark:text-orange-300 dark:hover:text-orange-100">{t.clearAll}</button>
      </div>}
    </div>
    <div id="achievement-results" role="tabpanel" aria-labelledby={`achievement-topic-${filters.topic}`} className="space-y-5">
      {!filtered.length && (
        <div className={cardBase}>
          <p>{t.empty}</p>
          {achievements.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {filters.q.trim() && <ClearFilterButton locale={locale} value={filters.q.trim()} onClear={() => writeFilters({ q: "" })} />}
              {filters.topic !== "all" && <ClearFilterButton locale={locale} label={t.categories[topics.indexOf(filters.topic)]} onClear={() => writeFilters({ topic: "all" })} />}
              {filters.rarity !== "all" && <ClearFilterButton locale={locale} label={t.rarityLabels[rarities.indexOf(filters.rarity)]} onClear={() => writeFilters({ rarity: "all" })} />}
              {filters.rewards && <ClearFilterButton locale={locale} label={t.rewardsOnly} onClear={() => writeFilters({ rewards: false })} />}
              {filters.incomplete && <ClearFilterButton locale={locale} label={t.incomplete} onClear={() => writeFilters({ incomplete: false })} />}
            </div>
          )}
        </div>
      )}
      {filters.sort === "topic" ? groups.map(({ topic, items }, index) => <section key={topic} className="space-y-3">
        {index === 1 && <HorizontalAdBanner className={adClass} placement="content" />}
        {index === 4 && <HorizontalAdBanner className={adClass} placement="content" />}
        {/* 묶음 제목: 이름 + 개수 배지 + 오른쪽으로 이어지는 선 (설명 줄은 뺌) */}
        <h2 className="flex items-center gap-2.5 pt-1 text-xl font-extrabold tracking-tight">
          {t.categories[topics.indexOf(topic)]}
          <span className="rounded-md bg-gray-200/80 px-2 py-0.5 text-xs font-bold text-gray-600 tabular-nums dark:bg-white/10 dark:text-gray-300">{items.length}</span>
          <span aria-hidden="true" className="h-px flex-1 bg-line" />
        </h2>
        {renderCards(items)}
      </section>) : <>{renderCards(filtered.slice(0, 12))}{filtered.length > 12 && <><HorizontalAdBanner className={adClass} placement="content" />{renderCards(filtered.slice(12))}</>}</>}
    </div>
    <section className={cardBase} aria-labelledby="achievement-faq-title">
      <h2 id="achievement-faq-title" className="mb-3 text-lg font-bold">{t.faqTitle}</h2>
      <dl className="space-y-3">{faq[locale].map(([question, answer], index) => <div key={question}><dt className="font-bold">{question}</dt><dd className="text-sm text-gray-600 dark:text-gray-300">{answer}{index === 0 && <> <button type="button" className="underline underline-offset-2" onClick={openImport}>{t.import}</button></>}</dd></div>)}</dl>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq[locale].map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })) }).replaceAll("<", "\\u003c") }} />
    </section>
    {dialogOpen && <ProfileDialog onClose={closeImport} dialog={dialog} locale={locale} active={progress.active} ids={ids} profiles={progress.profiles} onImport={importProfile} />}
  </main>;
}

function TopicTabs({ locale, selected, options, choose, count }: { locale: Locale; selected: Filters["topic"]; options: Filters["topic"][]; choose: (topic: Filters["topic"]) => void; count: (topic: Filters["topic"]) => number }) {
  const t = copy[locale];
  const strip = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState({ left: false, right: false });
  useEffect(() => {
    const element = strip.current;
    if (!element) return;
    const update = () => setOverflow({ left: element.scrollLeft > 1, right: element.scrollLeft + element.clientWidth < element.scrollWidth - 1 });
    const observer = new ResizeObserver(update);
    observer.observe(element);
    element.addEventListener("scroll", update, { passive: true });
    update();
    return () => { observer.disconnect(); element.removeEventListener("scroll", update); };
  }, []);
  return <div className="flex items-center gap-1">
    {overflow.left && <button type="button" aria-label={t.prev} className={actionClass} onClick={() => strip.current?.scrollBy({ left: -160 })}><ChevronLeft size={16} /></button>}
    <div ref={strip} role="tablist" aria-label={t.title} className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none]">
      {options.map((topic, index) => <button key={topic} id={`achievement-topic-${topic}`} type="button" role="tab" aria-selected={topic === selected} aria-controls="achievement-results" tabIndex={topic === selected ? 0 : -1}
        onClick={() => choose(topic)} onKeyDown={(event) => {
          const next = { ArrowLeft: (index + options.length - 1) % options.length, ArrowRight: (index + 1) % options.length, Home: 0, End: options.length - 1 }[event.key];
          if (next === undefined) return;
          event.preventDefault();
          choose(options[next]);
          const button = document.getElementById(`achievement-topic-${options[next]}`);
          button?.focus({ preventScroll: true });
          button?.scrollIntoView({ block: "nearest", inline: "nearest" });
        }}
        className={`shrink-0 whitespace-nowrap border-b-2 px-2 py-2 text-sm hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent ${topic === selected ? "border-orange-500 font-extrabold" : "border-transparent font-semibold"}`}>
        {topic === "all" ? t.all : t.categories[topics.indexOf(topic)]} <span className="text-xs tabular-nums">{count(topic)}</span>
      </button>)}
    </div>
    {overflow.right && <button type="button" aria-label={t.next} className={actionClass} onClick={() => strip.current?.scrollBy({ left: 160 })}><ChevronRight size={16} /></button>}
  </div>;
}

function SortMenu({ locale, selected, choose }: { locale: Locale; selected: Filters["sort"]; choose: (sort: Filters["sort"]) => void }) {
  const t = copy[locale];
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) menu.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
  }, [open]);
  return <div className="relative" onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }}>
    <button ref={button} type="button" className={actionClass} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} onKeyDown={(event) => { if (event.key === "ArrowDown") { event.preventDefault(); setOpen(true); } }}>{t.sort}: {t.sortLabels[sorts.indexOf(selected)]} ▾</button>
    {open && <div ref={menu} role="menu" aria-label={t.sort} className="absolute right-0 z-10 mt-1 min-w-48 rounded-lg border border-line bg-surface p-1 shadow-lg" onKeyDown={(event) => {
      if (event.key === "Escape") { event.preventDefault(); setOpen(false); button.current?.focus(); return; }
      if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
      const options = Array.from(menu.current?.querySelectorAll("button") ?? []);
      const index = options.findIndex((option) => option === document.activeElement);
      const next = { ArrowUp: (index + options.length - 1) % options.length, ArrowDown: (index + 1) % options.length, Home: 0, End: options.length - 1 }[event.key] ?? 0;
      event.preventDefault();
      options[next]?.focus();
    }}>
      {sorts.map((sort, index) => <button key={sort} type="button" role="menuitemradio" aria-checked={selected === sort} tabIndex={-1} className="block w-full rounded px-2 py-1.5 text-left text-sm hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-accent" onClick={() => { choose(sort); setOpen(false); button.current?.focus(); }}>{selected === sort && "✓ "}{t.sortLabels[index]}</button>)}
    </div>}
  </div>;
}

// 아이콘은 진한 바탕(#1d2127) + 희귀도 색 테두리 — 흰·은색 아이콘이 밝은 바탕에서 안 보이던 문제
const rarityBorder = ["border-[#c3c8d0]", "border-[#7ea6f6]", "border-[#f0b351]", "border-[#6fd3a7]"];
function AchievementCard({ item, locale, checked, timestamp, date, formatter, toggle, ready }: {
  item: Achievement; locale: Locale; checked: boolean; timestamp?: number; date: Intl.DateTimeFormat;
  formatter: Intl.NumberFormat; toggle: () => void; ready: boolean;
}) {
  const t = copy[locale];
  const title = localized(locale, item.name_en, item.name_ko, item.name_ja) || item.normalized_name;
  const description = localized(locale, item.description_en, item.description_ko, item.description_ja);
  const notes = localized(locale, item.notes_en, item.notes_ko, item.notes_ja) ?? [];
  const rewards = localized(locale, item.rewards_en, item.rewards_ko, item.rewards_ja) ?? [];
  const event = localized(locale, item.event_en, item.event_ko, item.event_ja);
  const questLink = safeLink(item.event_quest_link);
  const rarity = rarities.findIndex((value) => item.normalized_rarity === value);
  const side = item.normalized_side === "pmc" ? t.side.pmc : item.normalized_side === "scavs" ? t.side.scav : null;
  const tags = [side, item.hidden ? t.hidden : null].filter(Boolean);
  const details = (label: string, content: ReactNode) => <div className={`rounded-lg px-3 py-2 text-sm ${checked ? "bg-emerald-100/70 dark:bg-emerald-900/30" : "bg-surface-elevated"}`}><h4 className="mb-1 font-bold">{label}</h4>{content}</div>;
  const lines = (values: string[]) => <ul className="list-disc space-y-1 pl-4">{values.map((line, index) => <li key={index}><RichLine line={line} /></li>)}</ul>;
  // 달성 카드: cardBase 의 border-line·bg-surface 와 겹치면 초록이 안 먹어서 상태별로 따로 줌
  return <article id={item.anchor_slug} className={`rounded-xl border p-4 sm:p-5 flex scroll-mt-56 flex-col gap-3 target:ring-2 target:ring-orange-500 ${checked ? "border-emerald-300 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950/35" : "border-line bg-surface"}`}>
    <header className="flex flex-wrap items-start gap-3">
      {item.image_link && <Image src={item.image_link} width={64} height={64} alt="" className={`size-16 rounded-xl border-2 bg-[#1d2127] object-contain ${rarityBorder[rarity] ?? "border-line"}`} />}
      <div className="min-w-32 flex-1">
        <h3 className="font-extrabold">{title}</h3>
        {item.name_en && title !== item.name_en && <p className="text-xs text-gray-600 dark:text-gray-300">{item.name_en}</p>}
        <div className="mt-1 flex flex-wrap gap-1">
          {rarity >= 0 && <span className={`inline-flex items-center gap-1 rounded border border-line bg-surface-elevated px-1.5 py-0.5 text-xs font-semibold ${rarityText[rarity]}`}><RarityDot rarity={rarity} />{t.rarityLabels[rarity]}</span>}
          {tags.map((tag) => <span key={tag} className="rounded border border-line bg-surface-elevated px-1.5 py-0.5 text-xs">{tag}</span>)}
        </div>
      </div>
      {timestamp ? <span className="flex items-center gap-1 text-xs font-bold text-emerald-800 dark:text-emerald-300"><Check size={14} />{t.achieved} {date.format(timestamp * 1000)}</span>
        : <button type="button" aria-pressed={checked} disabled={!ready} onClick={toggle}
          className={`inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50 ${checked
            ? "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700 dark:border-emerald-400 dark:bg-emerald-400 dark:text-emerald-950 dark:hover:bg-emerald-300"
            : "border-line bg-surface hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-800 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-200"}`}>
          {checked ? <><Check size={15} strokeWidth={3} aria-hidden="true" />{t.achieved}</> : t.mark}</button>}
    </header>
    {description && <p className="text-sm leading-relaxed">{description}</p>}
    {!!notes.length && details(t.notes, lines(notes))}
    {(event || item.event_quest) && details(t.event, <p>{event}{event && item.event_quest && " · "}{questLink ? <a className="underline" href={questLink}>{item.event_quest}</a> : item.event_quest}</p>)}
    {!!rewards.length && details(t.rewards, lines(rewards))}
    <footer className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-2 text-xs text-gray-600 dark:text-gray-300">
      <span className="font-semibold">{item.players_completed_percent ? t.rate(formatter.format(item.players_completed_percent)) : t.unmeasured}</span>
      {(item.links ?? []).map((link, index) => {
        const href = safeLink(link.href);
        return href && <a key={index} href={href} className="font-semibold text-orange-700 underline decoration-orange-300 underline-offset-2 hover:text-orange-800 first-of-type:ml-auto dark:text-orange-300 dark:decoration-orange-300/50 dark:hover:text-orange-200">{localized(locale, link.label_en, link.label_ko, link.label_ja) || href} →</a>;
      })}
    </footer>
  </article>;
}
