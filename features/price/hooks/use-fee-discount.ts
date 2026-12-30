"use client";

import { useEffect, useState } from "react";

const storageKey = "eft-library:flea-fee-discount";

/** 정보 수집 시설 3레벨(플리마켓 수수료 30% 할인)을 지었는지. 시세와 은신처 제작 화면이 같이 씀 */
export function useFeeDiscount() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    try {
      setEnabled(localStorage.getItem(storageKey) === "1");
    } catch {
      // 저장소를 못 쓰면 할인 없이 계산
    }
  }, []);

  function update(next: boolean) {
    setEnabled(next);
    try {
      localStorage.setItem(storageKey, next ? "1" : "0");
    } catch {
      // 이번 화면에서만 적용
    }
  }

  return [enabled, update] as const;
}
