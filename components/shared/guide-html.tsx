import { Fragment, type ReactNode } from "react";

/** 가이드 HTML. 배열이면 조각 사이에 separator(중간 광고)를 React 요소로 넣음. HTML 자체에는 아무것도 넣지 않음 */
export function GuideHtml({ html, separator }: { html: string | string[]; separator?: ReactNode }) {
  return (Array.isArray(html) ? html : [html]).map((chunk, index) => (
    <Fragment key={index}>
      {index > 0 && separator}
      <div dangerouslySetInnerHTML={{ __html: chunk }} />
    </Fragment>
  ));
}
