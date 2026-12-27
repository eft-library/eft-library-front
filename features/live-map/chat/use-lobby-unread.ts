import { useEffect, useState } from "react";
import type { LiveMapChatMessageV3 } from "@/types/api/live-map-chat";

const STORAGE_KEY = "live-map:recruitment-last-read";
const MAX_AGE = 24 * 60 * 60 * 1000;
const MAX_COUNT = 9;

function readLastRead() {
  const oldest = Date.now() - MAX_AGE;
  try {
    return Math.max(Number(localStorage.getItem(STORAGE_KEY)) || 0, oldest);
  } catch {
    return oldest;
  }
}

/** Unread recruitment messages since the panel was last open, at most the past 24 hours. */
export function useLobbyUnread({ messages, myId, open }: {
  /** Newest first. */
  messages: LiveMapChatMessageV3[];
  myId?: string;
  open: boolean;
}) {
  // null until localStorage is available, so the server and first client render match.
  const [lastRead, setLastRead] = useState<number | null>(null);
  const latest = messages.length ? Date.parse(messages[0].create_time) : 0;

  useEffect(() => {
    setLastRead(readLastRead());
    const sync = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) setLastRead(readLastRead());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  useEffect(() => {
    if (!open || !latest) return;
    setLastRead((current) => Math.max(current ?? 0, latest));
    try {
      localStorage.setItem(STORAGE_KEY, String(Math.max(Number(localStorage.getItem(STORAGE_KEY)) || 0, latest)));
    } catch {
      // The badge still clears for this visit.
    }
  }, [open, latest]);

  const [oldest, setOldest] = useState(0);
  const unreadTimes = open || lastRead === null ? [] : messages
    .filter((message) => message.user.id !== myId)
    .map((message) => Date.parse(message.create_time))
    .filter((time) => time > Math.max(lastRead, oldest));
  const nextExpiry = unreadTimes.at(-1);

  useEffect(() => {
    if (nextExpiry === undefined) return;
    const timeout = window.setTimeout(
      () => setOldest(Date.now() - MAX_AGE),
      Math.max(0, nextExpiry + MAX_AGE - Date.now()),
    );
    return () => window.clearTimeout(timeout);
  }, [nextExpiry]);

  const count = unreadTimes.length;
  if (!count) return null;
  if (count > MAX_COUNT) return `${MAX_COUNT}+`;
  return String(count);
}
