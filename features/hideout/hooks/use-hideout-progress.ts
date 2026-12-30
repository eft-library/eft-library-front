"use client";

import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { HideoutUserItem, HideoutUserState } from "@/types/api/hideout";
import { getUserHideoutStations, saveHideoutStationItems, saveHideoutStations } from "../api";
import { emptyProgress, getModeProgress, setModeProgress, type HideoutProgress } from "../progress";
import type { HideoutPriceMode } from "../types";

const storageKey = "eft-library:hideout";
const saveDelay = 700;

type StoredProgress = Pick<HideoutUserState, "complete_list" | "item_list">;

function toProgress(value: Partial<StoredProgress> | null | undefined): HideoutProgress {
  const built = Array.isArray(value?.complete_list) ? value.complete_list.filter((id) => typeof id === "string") : [];
  const items = Array.isArray(value?.item_list)
    ? value.item_list.filter((item): item is HideoutUserItem => typeof item?.id === "string" && Number.isFinite(item.count) && item.count > 0)
    : [];
  return { built: new Set(built), items };
}

function readBrowser() {
  try {
    return toProgress(JSON.parse(localStorage.getItem(storageKey) ?? "null") as Partial<StoredProgress> | null);
  } catch {
    return emptyProgress;
  }
}

function writeBrowser({ built, items }: HideoutProgress) {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ complete_list: [...built], item_list: [...items] } satisfies StoredProgress));
    return true;
  } catch {
    return false;
  }
}

const isEmpty = ({ built, items }: HideoutProgress) => !built.size && !items.length;

export type ProgressSource = "loading" | "browser" | "account" | "error";
export type SaveState = "idle" | "saving" | "saved" | "error";

/**
 * 은신처 진행 상황. 로그인 전에는 이 브라우저에, 로그인하면 계정에 저장.
 * 게임 모드마다 따로 기록. 바꿀 때마다 자동 저장하고, 계정 저장은 잠깐 모아서 한 번에 보냄
 */
export function useHideoutProgress(mode: HideoutPriceMode) {
  const { data: session, status } = useSession();
  const accessToken = session?.accessToken;
  // 모든 모드를 합친 기록. 화면에는 지금 모드 것만 내보냄
  const [all, setAll] = useState(emptyProgress);
  const progress = useMemo(() => getModeProgress(all, mode), [all, mode]);
  const [source, setSource] = useState<ProgressSource>("loading");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [browserRecord, setBrowserRecord] = useState<HideoutProgress | null>(null);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(all);
  const token = useRef(accessToken);
  const pending = useRef({ stations: false, items: false });
  const isSending = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const isSignedIn = Boolean(accessToken);

  useEffect(() => {
    token.current = accessToken;
  }, [accessToken]);

  const show = useCallback((next: HideoutProgress) => {
    latest.current = next;
    setAll(next);
  }, []);

  const send = useCallback(async () => {
    window.clearTimeout(timer.current);
    if (isSending.current || !token.current) return;
    isSending.current = true;
    setSaveState("saving");
    try {
      // 보내는 동안 또 바뀌면 마지막 상태를 한 번 더 보냄
      while (pending.current.stations || pending.current.items) {
        const kind = pending.current.stations ? "stations" : "items";
        pending.current[kind] = false;
        try {
          if (kind === "stations") await saveHideoutStations([...latest.current.built], token.current);
          else await saveHideoutStationItems([...latest.current.items], token.current);
        } catch (error) {
          pending.current[kind] = true;
          throw error;
        }
      }
      setSaveState("saved");
    } catch {
      setSaveState("error");
    } finally {
      isSending.current = false;
    }
  }, []);

  useEffect(() => {
    if (status === "loading") return;
    if (!isSignedIn) {
      show(readBrowser());
      setBrowserRecord(null);
      setSaveState("idle");
      setSource("browser");
      const sync = (event: StorageEvent) => {
        if (event.key === storageKey) show(readBrowser());
      };
      window.addEventListener("storage", sync);
      return () => window.removeEventListener("storage", sync);
    }

    let isCurrent = true;
    setSource("loading");
    getUserHideoutStations(token.current ?? "")
      .then(({ user_hideout }) => {
        if (!isCurrent) return;
        const account = toProgress(user_hideout);
        const browser = readBrowser();
        show(account);
        setBrowserRecord(isEmpty(account) && !isEmpty(browser) ? browser : null);
        setSource("account");
      })
      .catch(() => {
        if (isCurrent) setSource("error");
      });
    return () => {
      isCurrent = false;
    };
  }, [attempt, isSignedIn, show, status]);

  const flush = useCallback(() => {
    if (pending.current.stations || pending.current.items) void send();
  }, [send]);

  // 창을 닫거나 다른 탭·화면으로 가면 기다리지 않고 바로 보냄
  useEffect(() => {
    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", flushWhenHidden);
    return () => {
      document.removeEventListener("visibilitychange", flushWhenHidden);
      flush();
    };
  }, [flush]);

  const isReady = source === "browser" || source === "account";

  const save = useCallback((next: HideoutProgress, changed: { stations: boolean; items: boolean }) => {
    if (!isReady) return;
    show(next);
    if (source === "browser") {
      setSaveState(writeBrowser(next) ? "saved" : "error");
      return;
    }
    if (changed.stations) pending.current.stations = true;
    if (changed.items) pending.current.items = true;
    setSaveState("saving");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void send(), saveDelay);
  }, [isReady, send, show, source]);

  const update = useCallback((next: HideoutProgress) => {
    save(setModeProgress(latest.current, mode, next), { stations: next.built !== progress.built, items: next.items !== progress.items });
  }, [mode, progress, save]);

  // 옮기기 전에 계정에서 먼저 적은 것이 있으면 그것도 남김
  const moveToAccount = useCallback(() => {
    if (!browserRecord) return;
    const { built, items } = latest.current;
    const isMoved = ({ id, found_in_raid: foundInRaid }: HideoutUserItem) => browserRecord.items.some((item) => item.id === id && item.found_in_raid === foundInRaid);
    save({
      built: new Set([...built, ...browserRecord.built]),
      items: [...browserRecord.items, ...items.filter((item) => !isMoved(item))],
    }, { stations: true, items: true });
    setBrowserRecord(null);
  }, [browserRecord, save]);

  return {
    progress,
    source,
    isReady,
    saveState,
    update,
    retry: source === "error" ? () => setAttempt((count) => count + 1) : () => void send(),
    moveToAccount: browserRecord ? moveToAccount : null,
  };
}
