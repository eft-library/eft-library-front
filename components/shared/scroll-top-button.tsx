"use client";

import { ArrowUp } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { isLiveMapPath } from "@/lib/config/live-map-path";

const labels = { ko: "맨 위로", en: "Back to top", ja: "一番上へ" } as const;

/** 화면 4개보다 긴 페이지에서, 화면 2개쯤 내려갔을 때만 오른쪽 아래에 나타남 */
export function ScrollTopButton({ locale }: { locale: keyof typeof labels }) {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const label = labels[locale];

  useEffect(() => {
    const update = () => {
      const screen = window.innerHeight;
      setVisible(document.documentElement.scrollHeight > screen * 4 && window.scrollY > screen * 2);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [pathname]);

  if (!visible || isLiveMapPath(pathname)) return null;

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        // 아주 긴 페이지에서 오래 굴러가지 않게, 멀면 바로 이동
        window.scrollTo({ top: 0, behavior: reduce || window.scrollY > window.innerHeight * 8 ? "instant" : "smooth" });
      }}
      className="fixed right-4 bottom-4 z-40 flex size-11 items-center justify-center rounded-lg border border-line bg-surface text-foreground shadow-lg hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-accent sm:right-6 sm:bottom-6 2xl:right-52 [@media(min-width:1664px)]:right-[calc((100vw-1280px)/2-0.5rem)]"
    >
      <ArrowUp aria-hidden="true" size={20} />
    </button>
  );
}
