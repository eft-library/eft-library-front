"use client";

import { useState, type ReactNode } from "react";

import { GuideHtml } from "@/components/shared/guide-html";
import { ZoomableImagePopup } from "@/components/shared/zoomable-image-popup";

interface ImagePopupState {
  src: string;
  alt: string;
  images?: Array<{ src: string; alt: string }>;
  index?: number;
}

export function ZoomableRichHtml({
  html,
  imageAlt,
  className = "",
  separator,
}: {
  html: string | string[];
  imageAlt: string;
  className?: string;
  /** html 이 여러 조각일 때 조각 사이에 넣을 것 (중간 광고) */
  separator?: ReactNode;
}) {
  const singleHtml = typeof html === "string" ? html : html.length === 1 ? html[0] : null;
  const [imagePopup, setImagePopup] = useState<ImagePopupState | null>(null);
  const navigateImagePopup = (index: number) => {
    setImagePopup((current) => {
      const image = current?.images?.[index];

      return image ? { ...image, images: current?.images, index } : current;
    });
  };

  return (
    <>
      <div
        className={`rich-html-content [&_img]:cursor-zoom-in ${className}`}
        onClick={(event) => {
          const target = event.target;

          if (!(target instanceof HTMLImageElement)) {
            return;
          }

          event.preventDefault();
          const images = Array.from(event.currentTarget.querySelectorAll("img"))
            .map((image) => ({
              src: image.currentSrc || image.src,
              alt: image.alt || imageAlt,
            }))
            .filter((image) => image.src);
          const src = target.currentSrc || target.src;
          const index = images.findIndex((image) => image.src === src);

          setImagePopup({
            src,
            alt: target.alt || imageAlt,
            images: images.length > 0 ? images : undefined,
            index: index >= 0 ? index : undefined,
          });
        }}
        dangerouslySetInnerHTML={singleHtml === null ? undefined : { __html: singleHtml }}
      >
        {singleHtml === null ? <GuideHtml html={html} separator={separator} /> : undefined}
      </div>
      <ZoomableImagePopup
        currentIndex={imagePopup?.index}
        image={imagePopup}
        images={imagePopup?.images}
        onClose={() => setImagePopup(null)}
        onNavigate={navigateImagePopup}
      />
    </>
  );
}
