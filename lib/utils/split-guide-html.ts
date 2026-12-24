/** 가이드의 <h3 id> 를 목차로 뽑음 */
export function getGuideHeadings(html: string) {
  return [...html.matchAll(/<h3[^>]*\sid="([^"]+)"[^>]*>([\s\S]*?)<\/h3>/g)].map(([, id, title]) => ({
    id,
    title: title.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").trim(),
  }));
}

const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);

/**
 * 나눠도 되는 자리: 맨 바깥 <h3> 앞. 소제목이 없는 글은 사진 묶음 바로 뒤에 오는 맨 바깥 <p> 앞.
 * 여닫는 태그 짝이 맞지 않으면 빈 배열 (= 나누지 않음).
 */
function findBreakpoints(html: string): number[] {
  const open: string[] = [];
  const headings: number[] = [];
  const paragraphs: number[] = [];
  let outer = "";
  let previousIsImage = false;

  for (const match of html.matchAll(/<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g)) {
    const tag = match[2]?.toLowerCase();
    if (!tag || VOID_TAGS.has(tag) || match[3].endsWith("/")) continue;
    if (match[1]) {
      if (open.pop() !== tag) return [];
      if (open.length === 0) previousIsImage = outer.includes("quest-image-wrapper");
      continue;
    }
    if (open.length === 0) {
      if (tag === "h3" && match.index > 0) headings.push(match.index);
      if (tag === "p" && previousIsImage) paragraphs.push(match.index);
      outer = match[3];
    }
    open.push(tag);
  }
  if (open.length > 0) return [];
  return headings.length > 0 ? headings : paragraphs;
}

/** 사진 줄·소제목·글자 수로 어림한 높이(px) */
function estimateHeight(html: string) {
  return (html.match(/<h3[\s>]/g)?.length ?? 0) * 95
    + (html.match(/quest-image-wrapper/g)?.length ?? 0) * 450
    + (html.replace(/<[^>]+>/g, "").length / 60) * 28;
}

/**
 * 긴 가이드를 화면에 그릴 때만 고르게 나눔 (사이에 중간 광고). 저장된 글은 그대로이고, 조각을 이으면 원문과 똑같음.
 * minHeight 마다 하나씩, 최대 maxBreaks 번 (기본: 3,000px 이상 1번, 6,000px 이상 2번).
 * minHeight 보다 짧거나 나눌 자리가 없으면 [html] 그대로.
 */
export function splitGuideHtml(html: string, { minHeight = 3000, maxBreaks = 2 } = {}): string[] {
  const total = estimateHeight(html);
  if (total < minHeight) return [html];

  const points = findBreakpoints(html).map((index) => ({ index, height: estimateHeight(html.slice(0, index)) }));
  const count = Math.min(maxBreaks, Math.floor(total / minHeight));
  const gap = total / (count + 1);
  const cuts: number[] = [];

  for (let i = 1; i <= count; i += 1) {
    const target = gap * i;
    const nearest = points
      .filter(({ index, height }) => Math.abs(height - target) < gap / 2 && index > (cuts.at(-1) ?? 0))
      .sort((a, b) => Math.abs(a.height - target) - Math.abs(b.height - target))[0];
    if (nearest) cuts.push(nearest.index);
  }
  return [0, ...cuts].map((start, i) => html.slice(start, cuts[i]));
}
