"use client";

import { ClearFilterButton } from "@/components/shared/clear-filter-button";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useListSearchQuery } from "@/hooks/use-list-search-query";
import { replaceQueryParams } from "@/lib/utils/replace-query-params";
import { Check, ChevronLeft, ChevronRight, EyeOff, Link2, Search } from "lucide-react";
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
const adClass = "my-0!";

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
  const renderCards = (items: Achievement[]) => <div className="grid gap-3 md:grid-cols-2">{items.map((item) => <AchievementCard key={item.id} item={item} locale={locale} checked={completed.has(item.id)} timestamp={profile?.done[item.id]} date={date} formatter={formatter} toggle={() => toggle(item.id)} ready={ready} />)}</div>;

  return <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 font-medium sm:px-6">
    <header className={cardBase}>
      <h1 className="mb-4 text-3xl font-black">{t.title}</h1>
      <dl className="grid grid-cols-3 gap-2 sm:grid-cols-6">{[t.all, ...t.rarityLabels, t.hidden].map((label, index) => <div key={label} className="rounded-lg bg-surface-elevated p-2 text-center"><dt className="text-xs font-bold">{label}</dt><dd className="text-xl font-extrabold tabular-nums">{stats[index]}</dd></div>)}</dl>
      <section className="mt-5 space-y-2 border-t border-line pt-4">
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
        <div className="flex items-center gap-3 text-sm font-bold"><progress className="h-2 min-w-0 flex-1 accent-emerald-600" aria-label={t.achieved} value={completed.size} max={Math.max(1, achievements.length)} />{t.achieved} {completed.size}/{achievements.length}</div>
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
      <div id="achievement-filters" className={`flex-wrap items-center gap-2 ${mobileFilters ? "flex" : "hidden"} md:flex`}>
        <fieldset className="flex flex-wrap gap-1 rounded-lg bg-surface-elevated p-1"><legend className="sr-only">{t.rarity}</legend>
          {(["all", ...rarities] as const).map((rarity, index) => <label key={rarity} className="cursor-pointer">
            <input type="radio" name="achievement-rarity" className="peer sr-only" checked={rarity === filters.rarity} onChange={() => writeFilters({ rarity })} />
            <span className="block rounded px-2 py-1 text-xs hover:bg-surface peer-checked:bg-surface peer-checked:font-bold peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-accent">{[t.all, ...t.rarityLabels][index]}</span>
          </label>)}
        </fieldset>
        <button type="button" aria-pressed={filters.rewards} onClick={() => writeFilters({ rewards: !filters.rewards })}
          className={`${actionClass} ${filters.rewards ? "border-orange-500 bg-orange-100 text-orange-900 dark:bg-orange-500/20 dark:text-orange-100" : ""}`}>
          {filters.rewards && "✓ "}{t.rewardsOnly}
        </button>
        {Object.keys(defaults).some((key) => filters[key as keyof Filters] !== defaults[key as keyof Filters]) && <button type="button" className={actionClass} onClick={() => writeFilters(defaults)}>{t.reset}</button>}
        <SortMenu locale={locale} selected={filters.sort} choose={(sort) => writeFilters({ sort })} />
        <div className="mt-1 w-full border-t border-line pt-2 lg:mt-0 lg:ml-auto lg:w-auto lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
          <button type="button" aria-pressed={filters.incomplete} onClick={() => writeFilters({ incomplete: !filters.incomplete })}
            className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:focus-visible:outline-emerald-400 ${filters.incomplete
              ? "border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800 dark:border-emerald-300 dark:bg-emerald-300 dark:text-emerald-950 dark:hover:bg-emerald-200"
              : "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-500/50 dark:bg-emerald-950/40 dark:text-emerald-200 dark:hover:bg-emerald-900/50"}`}>
            {filters.incomplete ? <Check size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}
            {t.incomplete}
          </button>
        </div>
      </div>
      <p aria-live="polite" className="text-xs text-gray-600 dark:text-gray-300">{filtered.length}{t.results}</p>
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
        <div><h2 className="text-lg font-bold">{t.categories[topics.indexOf(topic)]} <span className="text-sm text-gray-600 dark:text-gray-300">{items.length}</span></h2>
          {t.summaries[topics.indexOf(topic)] && <p className="text-sm text-gray-600 dark:text-gray-300">{t.summaries[topics.indexOf(topic)]}</p>}</div>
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
    {open && <div ref={menu} role="menu" aria-label={t.sort} className="absolute left-0 z-10 mt-1 min-w-48 rounded-lg border border-line bg-surface p-1 shadow-lg" onKeyDown={(event) => {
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

const rarityBorder = ["border-gray-400", "border-blue-500", "border-amber-500", "border-emerald-500"];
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
  const tags = [t.rarityLabels[rarity], side, item.hidden ? t.hidden : null].filter(Boolean);
  const details = (label: string, content: ReactNode) => <div className="rounded-lg bg-surface-elevated px-3 py-2 text-sm"><h4 className="mb-1 font-bold">{label}</h4>{content}</div>;
  const lines = (values: string[]) => <ul className="list-disc space-y-1 pl-4">{values.map((line, index) => <li key={index}><RichLine line={line} /></li>)}</ul>;
  return <article id={item.anchor_slug} className={`${cardBase} flex scroll-mt-56 flex-col gap-3 target:ring-2 target:ring-orange-500 ${checked ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/35" : ""}`}>
    <header className="flex flex-wrap items-start gap-3">
      {item.image_link && <Image src={item.image_link} width={64} height={64} alt="" className={`size-16 rounded-lg border bg-surface-elevated object-contain ${rarityBorder[rarity] ?? "border-line"}`} />}
      <div className="min-w-32 flex-1">
        <h3 className="font-extrabold"><a href={`#${encodeURIComponent(item.anchor_slug)}`} className="inline-flex items-center gap-1.5 hover:underline">{title}<Link2 size={14} aria-hidden="true" /></a></h3>
        {item.name_en && title !== item.name_en && <p className="text-xs text-gray-600 dark:text-gray-300">{item.name_en}</p>}
        <div className="mt-1 flex flex-wrap gap-1">{tags.map((tag) => <span key={tag} className="rounded border border-line bg-surface-elevated px-1.5 py-0.5 text-xs">{tag}</span>)}</div>
      </div>
      {timestamp ? <span className="flex items-center gap-1 text-xs font-bold text-emerald-800 dark:text-emerald-300"><Check size={14} />{t.achieved} {date.format(timestamp * 1000)}</span>
        : <button type="button" className={actionClass} aria-pressed={checked} disabled={!ready} onClick={toggle}>{checked ? `✓ ${t.achieved}` : t.mark}</button>}
    </header>
    {description && <p className="text-sm leading-relaxed">{description}</p>}
    {!!notes.length && details(t.notes, lines(notes))}
    {(event || item.event_quest) && details(t.event, <p>{event}{event && item.event_quest && " · "}{questLink ? <a className="underline" href={questLink}>{item.event_quest}</a> : item.event_quest}</p>)}
    {!!rewards.length && details(t.rewards, lines(rewards))}
    <footer className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-2 text-xs text-gray-600 dark:text-gray-300">
      <span className="font-semibold">{item.players_completed_percent ? t.rate(formatter.format(item.players_completed_percent)) : t.unmeasured}</span>
      {(item.links ?? []).map((link, index) => {
        const href = safeLink(link.href);
        return href && <a key={index} href={href} className="underline underline-offset-2">{localized(locale, link.label_en, link.label_ko, link.label_ja) || href}</a>;
      })}
    </footer>
  </article>;
}
