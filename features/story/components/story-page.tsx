import Link from "next/link";

import { StoryGuideToc } from "@/features/story/components/story-guide-toc";
import { getGuideHeadings, splitGuideHtml } from "@/lib/utils/split-guide-html";
import { HorizontalAdBanner, MAX_HORIZONTAL_ADS_LONG_GUIDE } from "@/components/shared/ad-banner";
import { RichHtmlImageViewer } from "@/components/shared/rich-html-image-viewer";
import { getStorySVG } from "@/assets/story/storySvg";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils/class-name";
import { formatIsoDateTime } from "@/lib/utils/date-time";
import { pickLocalizedField } from "@/lib/utils/localized-text";
import { type getStoryPageCopy } from "@/features/story/config";
import { StoryRoadmapFlow } from "@/features/story/components/story-roadmap-flow";
import type {
  StoryDetailEntry,
  StoryRoadmapNode,
  StorySelectorEntry,
} from "@/types/api/story";

interface StoryPageProps {
  storyId: string;
  selector: StorySelectorEntry[];
  detail: StoryDetailEntry;
  roadmap: StoryRoadmapNode[];
  locale: Locale;
  labels: ReturnType<typeof getStoryPageCopy>;
}

// 엔딩 4개는 SVG 가 없어서 tarkov.dev 업적 아이콘 (로드맵 엔딩 노드와 같은 그림)
const STORY_ENDING_ICONS: Record<string, string> = {
  survivor: "https://assets.tarkov.dev/achievement-68e8f02ff3a1196d1a05f2cb-icon.webp",
  savior: "https://assets.tarkov.dev/achievement-68e8f0575eb7e5ce5000ba0a-icon.webp",
  debtor: "https://assets.tarkov.dev/achievement-68e8f04eb841bc8ac305350a-icon.webp",
  fallen: "https://assets.tarkov.dev/achievement-68e8f042b8efa2bbeb009d89-icon.webp",
};

function getStorySectionHtml(
  detail: StoryDetailEntry,
  locale: Locale,
  prefix: "requirements" | "objectives" | "guide",
) {
  const content = pickLocalizedField(
    detail as unknown as Record<string, unknown>,
    locale,
    prefix,
  );

  return typeof content === "string" ? content : "";
}

function StoryRichSection({
  title,
  html,
  emptyLabel,
  anchorNavigation = false,
}: {
  title: string;
  html: string;
  emptyLabel: string;
  anchorNavigation?: boolean;
}) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700/50 dark:bg-gray-800/30">
      <h2 className="text-lg font-semibold">{title}</h2>
      {html ? (
        <StoryGuideToc headings={anchorNavigation ? getGuideHeadings(html) : []} label={title}>
          <RichHtmlImageViewer
            html={anchorNavigation ? splitGuideHtml(html) : html}
            separator={<HorizontalAdBanner placement="content" maxPerPage={MAX_HORIZONTAL_ADS_LONG_GUIDE} />}
            imageAltFallback={title}
            className={cn(
              "mt-5",
              anchorNavigation && "story-guide-content",
              "[&_:is(p,li)]:wrap-anywhere",
              "[&_td]:text-center [&_td]:align-middle [&_th]:text-center [&_th]:align-middle",
            )}
          />
        </StoryGuideToc>
      ) : (
        <p className="mt-5 text-sm text-gray-500 dark:text-gray-400">{emptyLabel}</p>
      )}
    </section>
  );
}

export function StoryPage({
  storyId,
  selector,
  detail,
  roadmap,
  locale,
  labels,
}: StoryPageProps) {
  const chapterTitle = String(
    pickLocalizedField(
      detail as unknown as Record<string, unknown>,
      locale,
      "title",
    ) ?? "",
  );
  const requirementsHtml = getStorySectionHtml(detail, locale, "requirements");
  const objectivesHtml = getStorySectionHtml(detail, locale, "objectives");
  const guideHtml = getStorySectionHtml(detail, locale, "guide");

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900 dark:bg-[#111418] dark:text-white">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
        <section className="pt-4 text-center">
          <h1 className="text-4xl font-black sm:text-5xl">{labels.pageTitle}</h1>
          <HorizontalAdBanner className="mt-8!" />
        </section>

        <section aria-label={labels.selectorLabel}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {selector.map((entry) => {
              const title = String(
                pickLocalizedField(
                  entry as unknown as Record<string, unknown>,
                  locale,
                  "title",
                ) ?? "",
              );
              const active = entry.id === storyId;
              const svg = getStorySVG(entry.id, 30, 30, "#c7e0e9");
              const iconImage = STORY_ENDING_ICONS[entry.id];

              return (
                <Link
                  key={entry.id}
                  href={`/story/${entry.id}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-14 items-center gap-2.5 rounded-lg border px-2.5 text-left transition focus:outline-none focus:ring-2 focus:ring-orange-400 focus:ring-offset-2 dark:focus:ring-offset-[#111418]",
                    active
                      ? "border-orange-400 bg-orange-50 text-orange-600 dark:border-orange-400/70 dark:bg-orange-500/10 dark:text-orange-300"
                      : "border-gray-200 bg-white text-gray-700 hover:border-orange-300 hover:text-orange-500 dark:border-[#2a3038] dark:bg-[#181c21] dark:text-gray-200 dark:hover:border-orange-500/60 dark:hover:text-orange-300",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-gray-100 text-slate-500 dark:bg-black/25 dark:text-slate-200",
                      active && "bg-gray-900 text-white dark:bg-white/10",
                    )}
                  >
                    {svg ??
                      (iconImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={iconImage}
                          alt=""
                          width={35}
                          height={40}
                          loading="lazy"
                          className="h-10 w-auto object-contain"
                        />
                      ) : null)}
                  </span>
                  <span className="line-clamp-2 text-sm font-bold leading-tight">
                    {title}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {storyId === "roadmap" ? (
          <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm dark:border-[#2a3038] dark:bg-[#181c21]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-xl font-black">{chapterTitle}</h2>
              </div>
              <div className="text-xs uppercase tracking-[0.18em] text-gray-400">
                {labels.updatedAtLabel}: {formatIsoDateTime(detail.update_time, locale)}
              </div>
            </div>
            <div className="mt-6">
              {roadmap.length > 0 ? (
                <StoryRoadmapFlow nodes={roadmap} locale={locale} />
              ) : (
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {labels.noSectionLabel}
                </p>
              )}
            </div>
          </section>
        ) : (
          <>
            <StoryRichSection
              title={labels.requirementsLabel}
              html={requirementsHtml}
              emptyLabel={labels.noSectionLabel}
            />
            <StoryRichSection
              title={labels.objectivesLabel}
              html={objectivesHtml}
              emptyLabel={labels.noSectionLabel}
            />
            <HorizontalAdBanner placement="content" className="my-0!" />
            <StoryRichSection
              title={labels.guideLabel}
              html={guideHtml}
              emptyLabel={labels.noSectionLabel}
              anchorNavigation
            />
          </>
        )}
      </div>
    </main>
  );
}
