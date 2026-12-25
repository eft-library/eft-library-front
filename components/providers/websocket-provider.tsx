"use client";

import { useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { recoverAuthentication, rejectAuthentication } from "@/lib/auth/auth-recovery";
import { useAuthRecovery } from "@/lib/auth/use-auth-recovery";

import { LocationEventCursor, LocationRealtimeClient } from "@/lib/websocket/location-client";
import { isRaidState } from "@/lib/websocket/raid-state";
import { normalizeNotificationMessage } from "@/lib/utils/notification";
import { useWsStore, type LogLocation } from "@/store/ws-store";
import type { MyPageNotificationEntry } from "@/types/api/mypage";

export function WebSocketProvider({ children }: { children: React.ReactNode }) {
  const { data: session, status, update } = useSession();
  const updateRef = useRef(update);
  const sessionRef = useRef(session);
  useEffect(() => { sessionRef.current = session; }, [session]);
  useEffect(() => { updateRef.current = update; }, [update]);
  const account = session?.userInfo?.email ?? session?.user?.email ?? null;
  const token = session?.accessToken;
  const recovery = useAuthRecovery();
  const reauthenticationRequired = recovery === "reauthentication-required" || session?.error === "ReauthenticationRequired" || session?.error === "UserNotRegistered";
  const previousAccount = useRef<string | null | undefined>(undefined);
  const cursorRef = useRef(new LocationEventCursor());

  useEffect(() => {
    if (status === "loading" || previousAccount.current === account) return;
    previousAccount.current = account;
    cursorRef.current = new LocationEventCursor();
    useWsStore.getState().resetLocationSession();
  }, [account, status]);

  useEffect(() => {
    const host = process.env.NEXT_PUBLIC_LOCATION_WS_HOST || process.env.NEXT_PUBLIC_REDIS_HOST;
    if (reauthenticationRequired) {
      useWsStore.getState().setLocationConnection("auth-required");
      return;
    }
    if (!account || !token || !host) {
      useWsStore.getState().setLocationConnection(account ? "reconnecting" : "disabled");
      return;
    }
    const client = new LocationRealtimeClient({
      host,
      getToken: async (forceRefresh) => {
        const current = sessionRef.current;
        if (forceRefresh && current?.accessToken) {
          const recovered = await recoverAuthentication(current.accessToken);
          if (recovered.status === "reauthentication-required") return undefined;
          if (recovered.status !== "refreshed") throw new Error("Session recovery temporarily unavailable");
          if (recovered.accessToken === current.accessToken) { await rejectAuthentication(current.accessToken); return undefined; }
          return recovered.accessToken;
        }
        const needsRefresh = !current?.accessToken || !current.accessTokenExpires || current.accessTokenExpires <= Date.now() + 60_000;
        const latest = needsRefresh ? await updateRef.current({ refreshAccessToken: true }) : current;
        if (latest?.error === "ReauthenticationRequired" || latest?.error === "UserNotRegistered") return undefined;
        if (latest?.error === "AccessTokenRefreshUnavailable" && !latest.accessToken) throw new Error("Session refresh temporarily unavailable");
        const latestAccount = latest?.userInfo?.email ?? latest?.user?.email;
        return latestAccount === account ? latest?.accessToken : undefined;
      },
      onStatus: (next, id) => useWsStore.getState().setLocationConnection(next, id),
      onMessage: (parsed) => {
        const store = useWsStore.getState();
        if (parsed.type === "init" && Array.isArray(parsed.notifications)) {
          store.setNotifications(parsed.notifications.map(normalizeNotificationMessage).filter((entry): entry is MyPageNotificationEntry => Boolean(entry)));
          return;
        }
        if (parsed.type === "message" || parsed.type === "notification") {
          const notification = normalizeNotificationMessage(parsed.data ?? parsed.payload);
          if (notification) store.prependNotification(notification);
          return;
        }
        const valid = (parsed.type === "wpf_location" && typeof parsed.payload === "string") ||
          (parsed.type === "wpf_raid_state" && isRaidState(parsed.payload)) ||
          (parsed.type === "wpf_log_location" && isLogLocation(parsed.payload));
        if (!valid) return;
        const metadata = cursorRef.current.accept(parsed);
        if (!metadata) return;
        if (metadata.replayed && parsed.type !== "wpf_raid_state" && store.latestRaidState?.value.is_active === false) return;
        if (parsed.type === "wpf_location" && typeof parsed.payload === "string") store.setLocation(parsed.payload, metadata);
        else if (parsed.type === "wpf_raid_state" && isRaidState(parsed.payload)) store.setRaidState(parsed.payload, metadata);
        else if (parsed.type === "wpf_log_location" && isLogLocation(parsed.payload)) store.setLogLocation(parsed.payload, metadata);
      },
    });
    client.start();
    const wake = () => { if (document.visibilityState === "visible") client.wake(); };
    const online = () => client.reconnect();
    window.addEventListener("online", online);
    window.addEventListener("focus", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      client.dispose();
      window.removeEventListener("online", online);
      window.removeEventListener("focus", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [account, token, reauthenticationRequired]);

  return <>{children}</>;
}

function isLogLocation(value: unknown): value is LogLocation {
  if (!value || typeof value !== "object") {
    return false;
  }

  const location = value as Record<string, unknown>;
  return (
    (typeof location.map === "string" || location.map === null) &&
    typeof location.x === "number" &&
    typeof location.y === "number" &&
    typeof location.z === "number" &&
    typeof location.observed_at === "string"
  );
}
