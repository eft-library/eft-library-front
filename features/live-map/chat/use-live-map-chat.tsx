"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLiveMapPanel } from "../components/live-map-panel-state";
import { useSession } from "next-auth/react";
import { getSessionQuietly } from "@/lib/auth/client-session";
import { recoverAuthentication, rejectAuthentication } from "@/lib/auth/auth-recovery";
import { useAuthRecovery } from "@/lib/auth/use-auth-recovery";
import { getApiBaseUrl } from "@/lib/config/app-env";
import type {
  PartyInvitePreferencesV3,
  ChatModerationStateV3,
  ChatUserActionsV3,
  ChatRestrictionDetailV3,
  PartyNotificationsV3,
  LiveMapChatChannel,
  LiveMapChatMessagesPageV3,
  LiveMapChatMessageV3,
  PartyInvitationAcceptResponseV3,
  PartyInvitationV3,
} from "@/types/api/live-map-chat";
import { liveMapChatRequest, LiveMapChatApiError } from "./api";
import {
  LiveMapChatRealtimeClient,
  type LiveMapChatRealtimeView,
} from "./realtime-client";

function mergeMessages(
  current: LiveMapChatMessageV3[],
  incoming: LiveMapChatMessageV3[],
) {
  const messages = new Map(current.map((message) => [message.id, message]));
  incoming.forEach((message) => messages.set(message.id, message));
  return [...messages.values()].sort((a, b) =>
    b.create_time.localeCompare(a.create_time) || b.id.localeCompare(a.id),
  );
}

function useLiveMapChatState() {
  const { data: session, status } = useSession();
  const token = session?.accessToken;
  const recovery = useAuthRecovery();
  const enabled = recovery !== "reauthentication-required" && (status !== "loading" || Boolean(token)) && session?.error !== "ReauthenticationRequired" && session?.error !== "UserNotRegistered" &&
    !(session?.error === "AccessTokenRefreshUnavailable" && !token);
  const account = session?.userInfo?.email ?? session?.user?.email;
  const { open, setOpen } = useLiveMapPanel("recruitment");
  const [view, setView] = useState<LiveMapChatRealtimeView>({
    connection: "auth-required",
    outgoing: [],
  });
  const [older, setOlder] = useState<
    Partial<Record<LiveMapChatChannel, LiveMapChatMessageV3[]>>
  >({});
  const [nextBefore, setNextBefore] = useState<
    Partial<Record<LiveMapChatChannel, string | null>>
  >({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const clientRef = useRef<LiveMapChatRealtimeClient | null>(null);
  const statusRequestRef = useRef<{ token: string; client: LiveMapChatRealtimeClient; promise: Promise<void> } | null>(null);
  const blockedStatusTokenRef = useRef<string | null>(null);
  const automaticFallbackClientRef = useRef<LiveMapChatRealtimeClient | null>(null);

  useEffect(() => {
    setOlder({});
    setNextBefore({});
    setError(null);
    setOpen(false);
    setView({ connection: "auth-required", outgoing: [] });
    if (!enabled) return;
    const url = new URL(`${getApiBaseUrl()}/api/live-map/v3/chat/ws`);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    const client = new LiveMapChatRealtimeClient({
      url: url.toString(),
      getToken: async () => {
        const latest = await getSessionQuietly();
        const latestAccount =
          latest?.userInfo?.email ?? latest?.user?.email;
        if (!account) return undefined;
        return latestAccount === account ? latest?.accessToken : undefined;
      },
      onChange: (next) => {
        if (next.connection === "auth-required" && token) { blockedStatusTokenRef.current = token; void recoverAuthentication(token).then(result => { if (result.status === "refreshed" && result.accessToken === token) void rejectAuthentication(token); }); }
        setView(next);
      },
    });
    clientRef.current = client;
    client.start();
    const wake = () => {
      if (document.visibilityState === "visible") client.wake();
    };
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      client.dispose();
      if (clientRef.current === client) clientRef.current = null;
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [account, token, enabled, setOpen]);

  const refreshStatus = useCallback(async () => {
    if (!enabled || !token) return;
    if (blockedStatusTokenRef.current === token) throw new LiveMapChatApiError(401, "LOGIN_REQUIRED");
    const client = clientRef.current;
    if (!client || client.hasStatusSnapshot) return;
    if (statusRequestRef.current?.token === token && statusRequestRef.current.client === client) return statusRequestRef.current.promise;
    const promise = (async () => {
      const preferencesRevision = client.invitePreferencesRevision;
      // Sequential fallback stops at the first authentication failure.
      const moderation = await liveMapChatRequest<ChatModerationStateV3>("/chat/me/moderation", token);
      if (clientRef.current !== client || client.hasStatusSnapshot) return;
      const notifications = await liveMapChatRequest<PartyNotificationsV3>("/party-invitations/notifications", token);
      if (clientRef.current !== client || client.hasStatusSnapshot) return;
      client.updateStatus(moderation, notifications);
      const preferences = await liveMapChatRequest<PartyInvitePreferencesV3>("/chat/me/party-invite-preferences", token);
      if (clientRef.current === client) client.updateInvitePreferences(preferences, preferencesRevision);
    })();
    statusRequestRef.current = { token, client, promise };
    try {
      await promise;
    } catch (failure) {
      if (failure instanceof LiveMapChatApiError && failure.status === 401) blockedStatusTokenRef.current = token;
      throw failure;
    } finally {
      if (statusRequestRef.current?.promise === promise) statusRequestRef.current = null;
    }
  }, [enabled, token]);

  useEffect(() => {
    // Current V3 snapshots carry all three states. REST only restores missing fields.
    if (enabled && token && view.connection === "connected" && (!view.snapshot?.moderation || !view.snapshot?.notifications || !view.snapshot?.party_invite_preferences)) {
      if (!clientRef.current || automaticFallbackClientRef.current === clientRef.current) return;
      automaticFallbackClientRef.current = clientRef.current;
      void refreshStatus().catch(() => undefined);
    }
  }, [enabled, token, refreshStatus, view.connection, view.snapshot?.moderation, view.snapshot?.notifications, view.snapshot?.party_invite_preferences]);

  const snapshot = enabled ? view.snapshot : undefined;
  const messages = useMemo(
    () => ({
      lobby: enabled ? mergeMessages(snapshot?.lobby ?? [], older.lobby ?? []) : [],
      party: enabled ? mergeMessages(snapshot?.party ?? [], older.party ?? []) : [],
    }),
    [enabled, older, snapshot],
  );
  const invitations = useMemo(
    () => snapshot?.party_invitations ?? [],
    [snapshot?.party_invitations],
  );
  const receivedInvitations = useMemo(
    () =>
      invitations.filter(
        (invitation) =>
          invitation.status === "pending" &&
          invitation.invitee_user_id === snapshot?.user?.id,
      ),
    [invitations, snapshot?.user?.id],
  );

  const request = useCallback(
    async <T,>(path: string, method = "GET", body?: unknown) => {
      const guestRead = method === "GET" && path.startsWith("/chat/messages?") && new URLSearchParams(path.split("?")[1]).get("channel") === "lobby";
      if (!enabled || (!token && !guestRead)) throw new LiveMapChatApiError(401, "LOGIN_REQUIRED");
      setBusy(true);
      setError(null);
      try {
        return await liveMapChatRequest<T>(path, token, method, body);
      } catch (failure) {
        const next = failure instanceof Error ? failure : new Error("CHAT_UNAVAILABLE");
        setError(next);
        throw next;
      } finally {
        setBusy(false);
      }
    },
    [token, enabled],
  );

  const storeInvitation = useCallback((invitation: PartyInvitationV3) => {
    setView((current) => {
      if (!current.snapshot) return current;
      return {
        ...current,
        snapshot: {
          ...current.snapshot,
          party_invitations: [
            invitation,
            ...current.snapshot.party_invitations.filter(
              (entry) => entry.invitation_id !== invitation.invitation_id,
            ),
          ],
        },
      };
    });
  }, []);

  return {
    enabled,
    moderation: snapshot?.moderation,
    canModerate: enabled && snapshot?.moderation.is_admin === true,
    canSend: enabled && Boolean(token) && view.connection === "connected" && snapshot?.moderation.restricted === false,
    invitationCount: snapshot?.notifications.party_invitation_count ?? 0,
    refreshStatus,
    getUserActions: (userId: string, roomId?: string) => liveMapChatRequest<ChatUserActionsV3>(`/chat/users/${encodeURIComponent(userId)}/actions${roomId ? `?${new URLSearchParams({ room_id: roomId })}` : ""}`, token),
    getRestrictions: (offset = 0, signal?: AbortSignal) => liveMapChatRequest<ChatRestrictionDetailV3[]>(`/chat/admin/restrictions?limit=50&offset=${offset}`, token, "GET", undefined, signal),
    open: enabled && open,
    setOpen,
    token,
    authStatus: status,
    connection: view.connection,
    connected: enabled && view.connection === "connected",
    actionError: error,
    error: error ?? (view.error ? new LiveMapChatApiError(view.error.status, view.error.msg, view.error.retry_after ?? 0) : null),
    clearError: () => setError(null),
    busy,
    me: snapshot?.user,
    onlineUsers: snapshot?.online_users,
    invitePreferences: snapshot?.party_invite_preferences,
    setInvitePreferences: async (allow: boolean) => {
      const client = clientRef.current;
      const preferencesRevision = client?.invitePreferencesRevision;
      const preferences = await request<PartyInvitePreferencesV3>("/chat/me/party-invite-preferences", "PUT", { allow_party_invites: allow });
      if (client && clientRef.current === client) {
        client.updateInvitePreferences(preferences, preferencesRevision);
        void refreshStatus().catch(() => undefined);
      }
      return preferences;
    },
    messages,
    outgoing: enabled ? view.outgoing : [],
    invitations,
    receivedInvitations,
    partyRoomId: snapshot?.party_room_id ?? null,
    nextBefore: {
      lobby: nextBefore.lobby ?? snapshot?.lobby_next_before ?? null,
      party: nextBefore.party ?? snapshot?.party_next_before ?? null,
    },
    sendMessage: (channel: LiveMapChatChannel, message: string, roomId?: string) => {
      setError(null);
      if (!enabled || !token || snapshot?.moderation.restricted !== false) return false;
      const sent = clientRef.current?.sendMessage(channel, message, roomId) ?? null;
      if (!sent) setError(new LiveMapChatApiError(503, "CHAT_UNAVAILABLE"));
      return Boolean(sent);
    },
    retryMessage: (requestId: string) =>
      enabled && Boolean(token) && snapshot?.moderation.restricted === false && (clientRef.current?.retryMessage(requestId) ?? false),
    reconnect: () => { if (enabled) clientRef.current?.reconnect(); },
    loadLatest: async (channel: LiveMapChatChannel, roomId?: string) => {
      const params = new URLSearchParams({ channel, limit: "50" });
      if (channel === "party" && roomId) params.set("room_id", roomId);
      const page = await request<LiveMapChatMessagesPageV3>(
        `/chat/messages?${params}`,
      );
      setOlder((current) => ({ ...current, [channel]: page.messages }));
      setNextBefore((current) => ({ ...current, [channel]: page.next_before }));
    },
    loadOlder: async (channel: LiveMapChatChannel, roomId?: string) => {
      const cursor = nextBefore[channel] ??
        (channel === "lobby" ? snapshot?.lobby_next_before : snapshot?.party_next_before);
      if (!cursor) return;
      const params = new URLSearchParams({ channel, before: cursor, limit: "50" });
      if (channel === "party" && roomId) params.set("room_id", roomId);
      const page = await request<LiveMapChatMessagesPageV3>(
        `/chat/messages?${params}`,
      );
      setOlder((current) => ({
        ...current,
        [channel]: mergeMessages(current[channel] ?? [], page.messages),
      }));
      setNextBefore((current) => ({ ...current, [channel]: page.next_before }));
    },
    invite: async (roomId: string, inviteeUserId: string) => {
      const invitation = await request<PartyInvitationV3>("/party-invitations", "POST", {
        room_id: roomId,
        invitee_user_id: inviteeUserId,
      });
      storeInvitation(invitation);
      void refreshStatus().catch(() => undefined);
      return invitation;
    },
    acceptInvitation: async (id: string) => {
      const result = await request<PartyInvitationAcceptResponseV3>(`/party-invitations/${encodeURIComponent(id)}/accept`, "POST");
      await refreshStatus().catch(() => undefined);
      return result;
    },
    rejectInvitation: async (id: string) => {
      const invitation = await request<PartyInvitationV3>(
        `/party-invitations/${encodeURIComponent(id)}/reject`,
        "POST",
      );
      storeInvitation(invitation);
      void refreshStatus().catch(() => undefined);
      return invitation;
    },
    revokeInvitation: async (id: string) => {
      const invitation = await request<PartyInvitationV3>(
        `/party-invitations/${encodeURIComponent(id)}`,
        "DELETE",
      );
      storeInvitation(invitation);
      void refreshStatus().catch(() => undefined);
      return invitation;
    },
    blockUser: async (userId: string) => {
      const result = await request<{ user_id: string; blocked: boolean }>(
        `/chat/blocks/${encodeURIComponent(userId)}`,
        "POST",
      );
      setView((current) => {
        if (!current.snapshot) return current;
        return {
          ...current,
          snapshot: {
            ...current.snapshot,
            lobby: current.snapshot.lobby.filter(
              (message) => message.user.id !== userId,
            ),
            party: current.snapshot.party.filter(
              (message) => message.user.id !== userId,
            ),
          },
        };
      });
      setOlder((current) => ({
        lobby: current.lobby?.filter((message) => message.user.id !== userId),
        party: current.party?.filter((message) => message.user.id !== userId),
      }));
      return result;
    },
    getBlockedUsers: () =>
      request<Array<{ id: string; nickname: string }>>("/chat/blocks"),
    unblockUser: (userId: string) =>
      request<{ user_id: string; blocked: boolean }>(
        `/chat/blocks/${encodeURIComponent(userId)}`,
        "DELETE",
      ),
    restrictUser: (userId: string, reason: string, expiresAt: string | null) =>
      request<{ user_id: string; restricted: boolean }>(`/chat/admin/restrictions/${encodeURIComponent(userId)}`, "PUT", { reason, expires_at: expiresAt }),
    unrestrictUser: (userId: string) =>
      request<{ user_id: string; restricted: boolean }>(`/chat/admin/restrictions/${encodeURIComponent(userId)}`, "DELETE"),
    reportMessage: (
      messageId: string,
      reason: "spam" | "abuse" | "inappropriate" | "personal_info" | "other",
      detail?: string,
    ) =>
      request<{ id: string }>(
        `/chat/messages/${encodeURIComponent(messageId)}/report`,
        "POST",
        { reason, ...(detail?.trim() ? { detail: detail.trim() } : {}) },
      ),
  };
}

const LiveMapChatContext = createContext<ReturnType<typeof useLiveMapChatState> | null>(null);

export function LiveMapChatProvider({ children }: { children: ReactNode }) {
  const value = useLiveMapChatState();
  return <LiveMapChatContext.Provider value={value}>{children}</LiveMapChatContext.Provider>;
}

export function useLiveMapChat() {
  const value = useContext(LiveMapChatContext);
  if (!value) throw new Error("LiveMapChatProvider is missing");
  return value;
}
