"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

const storageKey = "eft-library:price-favorites";
const changeEvent = "eft-library:price-favorites-change";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(changeEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(changeEvent, onChange);
  };
}

function read() {
  try {
    return localStorage.getItem(storageKey) ?? "[]";
  } catch {
    return "[]";
  }
}

function parse(value: string) {
  try {
    const ids: unknown = JSON.parse(value);
    return new Set(Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : []);
  } catch {
    return new Set<string>();
  }
}

/** 즐겨찾기한 아이템 id. 로그인 없이 이 브라우저에 저장 */
export function usePriceFavorites() {
  const stored = useSyncExternalStore(subscribe, read, () => "[]");
  const favorites = useMemo(() => parse(stored), [stored]);
  const toggleFavorite = useCallback((id: string) => {
    const next = parse(read());
    if (!next.delete(id)) next.add(id);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...next]));
    } catch {
      return;
    }
    window.dispatchEvent(new Event(changeEvent));
  }, []);

  return { favorites, toggleFavorite };
}
