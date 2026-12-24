"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

type AdBannerProps = {
  dataAdSlot?: string;
  dataAdFormat?: "auto" | "horizontal" | "vertical" | "rectangle" | string | null;
  dataFullWidthResponsive?: boolean | null;
  maxWidth?: number;
  minHeight?: number;
  className?: string;
  style?: CSSProperties;
  lazy?: boolean;
  /** 한 페이지(main)에서 이 개수를 넘는 가로 광고는 그리지도 요청하지도 않음 */
  maxPerPage?: number;
};

const MAX_HORIZONTAL_ADS = 3;
/** 아주 긴 가이드 안의 광고만 예외로 4번째까지 */
export const MAX_HORIZONTAL_ADS_LONG_GUIDE = 4;

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

export function AdBanner({
  dataAdSlot = process.env.NEXT_PUBLIC_ADSENSE_VERTICAL_SLOT ?? "2690838054",
  dataAdFormat = "auto",
  dataFullWidthResponsive = true,
  maxWidth = 1220,
  minHeight = 250,
  className = "",
  style,
  lazy = false,
  maxPerPage,
}: AdBannerProps) {
  const container = useRef<HTMLDivElement>(null);
  const requested = useRef(false);
  const [hasWidth, setHasWidth] = useState(false);
  const [isWithinLimit, setIsWithinLimit] = useState(!maxPerPage);
  const [isNearViewport, setIsNearViewport] = useState(!lazy);
  const clientId = process.env.NEXT_PUBLIC_ADSENSE;

  const mergedStyle = useMemo<CSSProperties>(
    () => ({
      display: "block",
      width: "100%",
      minHeight,
      ...style,
    }),
    [minHeight, style],
  );

  useEffect(() => {
    const element = container.current;
    if (!element || !maxPerPage) return;

    const page = element.closest("main") ?? document;
    const updateLimit = () => {
      const order = Array.from(page.querySelectorAll("[data-horizontal-ad]")).indexOf(element);
      setIsWithinLimit(order >= 0 && order < maxPerPage);
    };

    updateLimit();
    const observer = new MutationObserver(updateLimit);
    observer.observe(page, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [maxPerPage]);

  useEffect(() => {
    const element = container.current;
    if (!element || hasWidth || !isWithinLimit) return;
    if (element.clientWidth > 0) {
      setHasWidth(true);
      return;
    }
    const observer = new ResizeObserver(() => {
      if (element.clientWidth > 0) {
        observer.disconnect();
        setHasWidth(true);
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasWidth, isWithinLimit]);

  useEffect(() => {
    const element = container.current;
    if (!element || isNearViewport) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        setIsNearViewport(true);
      }
    }, { rootMargin: "600px 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, [isNearViewport]);

  useEffect(() => {
    if (!isWithinLimit || !hasWidth || !isNearViewport || !clientId || !dataAdSlot || requested.current) {
      return;
    }

    requested.current = true;
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch (error) {
      console.error("Google AdSense script load error:", error);
    }
  }, [clientId, dataAdSlot, hasWidth, isNearViewport, isWithinLimit]);

  if (!clientId || !dataAdSlot) {
    return null;
  }

  const fullWidthResponsive =
    dataFullWidthResponsive === null
      ? undefined
      : dataFullWidthResponsive
        ? "true"
        : "false";

  return (
    <div
      ref={container}
      data-horizontal-ad={maxPerPage ? "" : undefined}
      hidden={!isWithinLimit}
      className={`mx-auto my-4 min-w-0 w-full px-2 text-center has-[>ins[data-ad-status=unfilled]]:hidden ${className}`}
      style={{ maxWidth, minHeight: maxPerPage ? style?.height : undefined }}
    >
      {hasWidth && isNearViewport && (isWithinLimit || requested.current) && <ins
        className="adsbygoogle"
        style={mergedStyle}
        data-ad-client={clientId}
        data-ad-slot={dataAdSlot}
        data-ad-format={dataAdFormat ?? undefined}
        data-full-width-responsive={fullWidthResponsive}
      />}
    </div>
  );
}

export function HorizontalAdBanner({
  className,
  placement = "top",
  height = 90,
  maxPerPage = MAX_HORIZONTAL_ADS,
}: {
  className?: string;
  placement?: "top" | "content";
  height?: CSSProperties["height"];
  maxPerPage?: number;
}) {
  const inContent = placement === "content";
  const placementSlot = inContent
    ? process.env.NEXT_PUBLIC_ADSENSE_IN_CONTENT_SLOT
    : process.env.NEXT_PUBLIC_ADSENSE_TOP_SLOT;

  return (
    <AdBanner
      dataAdFormat={null}
      dataFullWidthResponsive={null}
      dataAdSlot={
        placementSlot ??
        process.env.NEXT_PUBLIC_ADSENSE_HORIZONTAL_SLOT ??
        process.env.NEXT_PUBLIC_ADSENSE_SIDE_SLOT ??
        "8601640289"
      }
      maxWidth={728}
      minHeight={0}
      className={`relative overflow-hidden px-0! ${inContent ? "my-8" : "my-0"} ${className ?? ""}`}
      style={{ height }}
      lazy={inContent}
      maxPerPage={maxPerPage}
    />
  );
}

export function VerticalAdBanner({
  className,
  maxWidth = 160,
  side,
}: {
  className?: string;
  maxWidth?: number;
  side?: "left" | "right";
}) {
  const railSlot = side === "left" ? process.env.NEXT_PUBLIC_ADSENSE_RAIL_LEFT_SLOT
    : side === "right" ? process.env.NEXT_PUBLIC_ADSENSE_RAIL_RIGHT_SLOT : undefined;

  return (
    <AdBanner
      dataAdFormat="vertical"
      dataFullWidthResponsive={false}
      dataAdSlot={
        railSlot ??
        process.env.NEXT_PUBLIC_ADSENSE_SIDE_SLOT ??
        process.env.NEXT_PUBLIC_ADSENSE_VERTICAL_SLOT ??
        "2690838054"
      }
      maxWidth={maxWidth}
      minHeight={600}
      className={className}
      style={{ minWidth: 160, width: 160, height: 600 }}
    />
  );
}
