"use client";

import { useEffect, type RefObject } from "react";

const headerSpace = 73;
const bottomSpace = 16;
const minimumHeight = 320;

/** 옆 창이 항상 화면 안에서 끝나게 함. 페이지를 안 내려도 창 안의 스크롤만으로 끝까지 볼 수 있음 */
export function useFitHeight(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) return;
    let frame = 0;
    const fit = () => {
      frame = 0;
      const top = Math.max(element.getBoundingClientRect().top, headerSpace);
      element.style.maxHeight = `${Math.max(window.innerHeight - top - bottomSpace, minimumHeight)}px`;
    };
    const schedule = () => { frame ||= requestAnimationFrame(fit); };
    // 위쪽 광고가 나중에 떠서 밀리는 경우까지
    const observer = new ResizeObserver(schedule);
    observer.observe(document.body);
    fit();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      element.style.maxHeight = "";
    };
  }, [enabled, ref]);
}
