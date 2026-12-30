import { Fragment, type ReactNode } from "react";

import { HorizontalAdBanner } from "@/components/shared/ad-banner";

/** 광고 뒤에 이만큼은 더 있어야 넣음. 목록 맨 끝에 광고만 붙지 않게 */
const minItemsAfterAd = 5;

/**
 * 긴 목록을 나눠 그 사이에 광고를 넣음. after 는 광고 앞에 올 줄 수.
 * 검색으로 목록이 짧아지면 광고를 지우지 않고 숨김. 지웠다 다시 만들면 광고를 또 요청하게 됨.
 */
export function ListWithAds<T>({ items, after, children }: { items: T[]; after: readonly number[]; children: (items: T[], part: number) => ReactNode }) {
  return [0, ...after].map((start, part) => {
    const rows = items.slice(start, after[part]);
    return (
      <Fragment key={start}>
        {part > 0 && (
          <div hidden={items.length < start + minItemsAfterAd}>
            <HorizontalAdBanner placement="content" />
          </div>
        )}
        {rows.length > 0 && children(rows, part)}
      </Fragment>
    );
  });
}
