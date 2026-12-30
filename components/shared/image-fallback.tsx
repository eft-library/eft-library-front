"use client";

import { useEffect } from "react";

import type { Locale } from "@/i18n/config";

const pendingLabel: Record<Locale, string> = {
  ko: "이미지 준비 중",
  en: "Image coming soon",
  ja: "画像準備中",
};

// 지도 타일·층 그림(없는 게 정상일 수 있음)과 1px 추적용 그림은 건드리지 않음
const ignored = ".leaflet-tile, .leaflet-image-layer, [data-no-image-fallback]";

/** 칸 크기에 맞춰 그림 표시만(작은 칸) 또는 글자까지(큰 칸) 보여 주는 SVG. 비율이 없어 어떤 칸에도 찌그러지지 않음 */
function pendingImage(label: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">
<style>
#i{transform:scale(.8)}text{display:none;font:600 13px system-ui,sans-serif;fill:#8a93a3}
@media (max-width:27px),(max-height:27px){#i{transform:scale(.6)}}
@media (min-width:56px) and (min-height:56px){#i{transform:scale(1.25)}}
@media (min-width:120px) and (min-height:88px){#i{transform:translateY(-12px) scale(1.5)}text{display:block}}
</style>
<svg x="50%" y="50%" overflow="visible">
<g id="i" fill="none" stroke="#8a93a3" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="-10" y="-8" width="20" height="16" rx="2.5"/><circle cx="-4.5" cy="-3" r="1.6"/><path d="M-10 5l5.5-5 4 3.5L4-2.5 10 3.5"/></g>
<text y="28" text-anchor="middle">${label}</text>
</svg></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/**
 * 열리지 않는 그림을 "이미지 준비 중" 표시로 바꿈. 레이아웃에 한 번만 넣으면 모든 페이지에 적용됨.
 * 원래 주소는 페이지를 열 때마다 다시 시도하므로, 그림이 올라오면 저절로 그림이 나옴.
 */
export function ImageFallback({ locale }: { locale: Locale }) {
  useEffect(() => {
    const pending = pendingImage(pendingLabel[locale]);

    function replace(image: HTMLImageElement) {
      if (image.src.startsWith("data:") || image.matches(ignored)) return;
      if (image.getAttribute("width") === "1" || image.getAttribute("height") === "1") return;
      image.dataset.imagePending = "";
      image.removeAttribute("srcset");
      image.src = pending;
    }

    // error·load 는 위로 올라오지 않으므로 capture 로 받음
    function handleError(event: Event) {
      if (event.target instanceof HTMLImageElement) replace(event.target);
    }

    function handleLoad(event: Event) {
      const image = event.target;
      if (image instanceof HTMLImageElement && "imagePending" in image.dataset && !image.src.startsWith("data:")) {
        delete image.dataset.imagePending;
      }
    }

    document.addEventListener("error", handleError, true);
    document.addEventListener("load", handleLoad, true);

    // 이 코드가 켜지기 전에 이미 실패한 그림. 크기가 0인 SVG 를 잘못 바꾸지 않게 한 번 더 열어 확인
    for (const image of document.images) {
      if ("imagePending" in image.dataset) {
        image.src = pending;
      } else if (image.complete && image.naturalWidth === 0 && image.currentSrc) {
        const failed = image.currentSrc;
        const probe = new Image();
        probe.onerror = () => {
          if (image.isConnected && image.currentSrc === failed) replace(image);
        };
        probe.src = failed;
      }
    }

    return () => {
      document.removeEventListener("error", handleError, true);
      document.removeEventListener("load", handleLoad, true);
    };
  }, [locale]);

  return null;
}
