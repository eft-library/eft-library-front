"use client";

import { useEffect, useRef, useState, type UIEvent } from "react";

export function useChatScroll(
  messageCount: number,
  outgoingCount: number,
  active: boolean,
  bottomThreshold: number,
) {
  const [hasNewMessage, setHasNewMessage] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const atBottomRef = useRef(true);
  const loadingOlderRef = useRef(false);
  const previousCountRef = useRef(0);

  useEffect(() => {
    if (!active) return;
    const frame = requestAnimationFrame(() => {
      const list = listRef.current;
      if (!list) return;
      const count = messageCount + outgoingCount;
      if (loadingOlderRef.current) {
        loadingOlderRef.current = false;
        previousCountRef.current = count;
        return;
      }
      if (atBottomRef.current || previousCountRef.current === 0) {
        list.scrollTop = list.scrollHeight;
        setHasNewMessage(false);
      } else if (count > previousCountRef.current) {
        setHasNewMessage(true);
      }
      previousCountRef.current = count;
    });
    return () => cancelAnimationFrame(frame);
  }, [active, messageCount, outgoingCount]);

  async function loadOlder(load: () => Promise<unknown>) {
    const list = listRef.current;
    const previousHeight = list?.scrollHeight ?? 0;
    const previousTop = list?.scrollTop ?? 0;
    loadingOlderRef.current = true;
    try {
      await load();
      requestAnimationFrame(() => {
        if (list) list.scrollTop = previousTop + list.scrollHeight - previousHeight;
        loadingOlderRef.current = false;
      });
    } catch {
      loadingOlderRef.current = false;
    }
  }

  function scrollToLatest() {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
    atBottomRef.current = true;
    setHasNewMessage(false);
  }

  function onScroll({ currentTarget: list }: UIEvent<HTMLDivElement>) {
    atBottomRef.current = list.scrollHeight - list.scrollTop - list.clientHeight < bottomThreshold;
    if (atBottomRef.current) setHasNewMessage(false);
  }

  return { hasNewMessage, listRef, loadOlder, scrollToLatest, onScroll };
}
