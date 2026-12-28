"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { signIn } from "next-auth/react";
import { Crown, LockKeyhole, MapPin, RefreshCw, Users, X } from "lucide-react";
import type { LiveMapFloor } from "@/types/api/live-map";
import type {
  PartyMarkerResponseV3,
  PartyRoomListV3,
} from "@/types/api/live-map-party";
import {
  PartyConfirmDialog,
  type PartyConfirmKind,
} from "./party-confirm-dialog";
import { PartyPassword } from "./party-password";
import { PartyLiveControls } from "./party-live-controls";
import { PartyApiError, partyRequest } from "./api";
import { partyErrorText, partyText, type PartyLocale } from "./copy";
import {
  PartyMarkerForm,
  PartyMemberForm,
  PartyRoomForm,
  partyButton,
  partyInput,
} from "./party-forms";
import type { LiveMapPartyController } from "./use-live-map-party";
import { useLiveMapChat } from "../chat/use-live-map-chat";
import { chatErrorText } from "../chat/copy";
import { PartyChatSection } from "../chat/party-chat-section";

export function LiveMapPartyPanel({
  party,
  locale,
  floors,
  activeFloorId,
  onFocus,
  onPlace,
}: {
  party: LiveMapPartyController;
  locale: PartyLocale;
  floors: LiveMapFloor[];
  activeFloorId: string;
  onFocus: (marker: PartyMarkerResponseV3) => void;
  onPlace: () => void;
}) {
  const t = (ko: string, en: string, ja: string) =>
    partyText(locale, ko, en, ja);
  const chat = useLiveMapChat();
  const [confirmation, setConfirmation] = useState<{
    kind: PartyConfirmKind;
    message: string;
    path: string;
    method: string;
    body?: unknown;
    result: "snapshot" | "leave" | "refresh";
  } | null>(null);
  const [search, setSearch] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [loginRequired, setLoginRequired] = useState(false);
  const [form, setForm] = useState<"create" | "settings" | string | null>(null);
  const panelRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const markerFormRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { open, setOpen, setPlacing } = party;
  const snapshot = party.snapshot;
  const owner = snapshot?.me.role === "owner";
  const visibleMarkers =
    snapshot?.markers.filter((marker) => marker.map_id === party.mapId) ?? [];
  const params = new URLSearchParams({
    limit: "20",
    offset: String(offset),
    ...(submittedSearch ? { search: submittedSearch } : {}),
  });
  const rooms = useQuery({
    queryKey: ["live-map-party-rooms", submittedSearch, offset],
    queryFn: ({ signal }) =>
      partyRequest<PartyRoomListV3>(
        `?${params}`,
        undefined,
        "GET",
        undefined,
        signal,
      ),
    enabled: party.open && !party.roomId,
    refetchInterval: 15000,
    retry: false,
  });
  useEffect(() => {
    setForm(null);
    setConfirmation(null);
  }, [party.roomId]);
  useEffect(() => {
    if (party.token) setLoginRequired(false);
  }, [party.token]);
  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus();
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setPlacing(false);
        buttonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [open, setOpen, setPlacing]);
  const error =
    party.error ?? party.mapError ?? (!party.roomId ? rooms.error : null);
  const selectedMarker = snapshot?.markers.find(
    (marker) =>
      marker.id === party.editingId && marker.map_id === party.mapId,
  );
  const canEdit =
    selectedMarker &&
    (owner || selectedMarker.created_by_member_id === snapshot?.me.id);
  const markerFormVisible = !!party.point || !!canEdit;
  const connectionLabel = party.connected
    ? t("실시간 연결됨", "Live connection active", "リアルタイム接続中")
    : party.connection === "auth-required"
      ? t("로그인이 필요합니다", "Sign-in required", "ログインが必要です")
      : party.connection === "limited"
        ? t(
            "연결 제한 · 잠시 기다려 주세요",
            "Connection limit · please wait",
            "接続制限・しばらくお待ちください",
          )
        : party.connection === "stopped"
          ? t("연결 중단", "Connection stopped", "接続停止")
          : t(
              "실시간 서버에 연결 중…",
              "Connecting to the live server…",
              "リアルタイムサーバーに接続中…",
            );
  useEffect(() => {
    if (!open || (!party.point && !canEdit)) return;
    const frame = requestAnimationFrame(() => {
      const content = contentRef.current;
      const form = markerFormRef.current;
      if (!content || !form) return;
      content.scrollTop +=
        form.getBoundingClientRect().top -
        content.getBoundingClientRect().top -
        16;
      form
        .querySelector<HTMLInputElement>("input")
        ?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, party.point, party.editingId, canEdit]);

  const confirmAction = (
    kind: PartyConfirmKind,
    message: string,
    path: string,
    method: string,
    body?: unknown,
    result: "snapshot" | "leave" | "refresh" = "snapshot",
  ) => {
    party.setError(null);
    setConfirmation({ kind, message, path, method, body, result });
  };
  return (
    <div className="pointer-events-none absolute right-3 top-3 z-[1200] flex max-w-[calc(100%-1.5rem)] flex-col items-end">
      {confirmation && (
        <PartyConfirmDialog
          kind={confirmation.kind}
          message={confirmation.message}
          locale={locale}
          error={party.error}
          onDismiss={() => setConfirmation(null)}
          onConfirm={() =>
            party.run(
              confirmation.path,
              confirmation.method,
              confirmation.body,
              confirmation.result,
            )
          }
        />
      )}
      {party.placing && !party.open && (
        <div
          role="status"
          className="pointer-events-auto mb-2 flex max-w-full items-center gap-2 rounded-lg border border-orange-300 bg-white p-3 text-xs text-gray-800 shadow-lg dark:border-orange-800 dark:bg-[#1f2124] dark:text-gray-100"
        >
          <span>
            {t(
              "지도의 빈 곳을 클릭하거나 터치하세요.",
              "Click or tap an empty point on the map.",
              "マップの空いている場所をタップしてください。",
            )}
          </span>
          <button
            className={partyButton}
            onClick={() => party.setPlacing(false)}
          >
            {t("취소", "Cancel", "キャンセル")}
          </button>
        </div>
      )}
      {party.open && (
        <section
          ref={panelRef}
          tabIndex={-1}
          aria-label={t(
            "라이브 맵 파티",
            "Live map party",
            "ライブマップのパーティー",
          )}
          className="pointer-events-auto mb-2 flex max-h-[min(70dvh,42rem)] w-[22rem] max-w-full flex-col overflow-hidden rounded-xl border border-gray-300 bg-white text-gray-900 shadow-xl outline-none dark:border-[#3a3d41] dark:bg-[#1f2124] dark:text-gray-100"
        >
          <header className="flex shrink-0 items-center gap-2 border-b border-gray-200 px-8 py-3 sm:px-4 dark:border-[#3a3d41]">
            {party.roomId && (
              <span
                role="status"
                aria-label={connectionLabel}
                title={connectionLabel}
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gray-100 dark:bg-[#2a2d31]"
              >
                <span
                  className={`h-2 w-2 rounded-full ${party.connected ? "bg-emerald-500" : "bg-amber-500"}`}
                />
              </span>
            )}
            <Users className="h-4 w-4 text-orange-500" />
            <h2 className="min-w-0 flex-1 truncate font-bold">
              {t("파티", "Party", "パーティー")}
            </h2>
            <button
              type="button"
              className={partyButton}
              aria-label={t("닫기", "Close", "閉じる")}
              onClick={() => {
                party.setOpen(false);
                party.setPlacing(false);
                buttonRef.current?.focus();
              }}
            >
              <X className="h-4 w-4" />
            </button>
          </header>
          <div
            ref={contentRef}
            className="space-y-4 overflow-y-auto overscroll-contain p-4"
          >
            {chat.enabled && chat.actionError && <p role="alert" className="mx-3 mt-3 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200">{chatErrorText(chat.actionError, locale)}</p>}
            {error && (!markerFormVisible || error !== party.error) && (
              <p
                role="alert"
                className="rounded-md border border-red-300 bg-red-50 p-2 text-xs leading-5 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
              >
                {partyErrorText(error, locale)}
              </p>
            )}
            {error instanceof PartyApiError && error.status === 401 && (
              <button
                type="button"
                className={partyButton}
                onClick={() => void signIn("google")}
              >
                {t("다시 로그인", "Sign in again", "再ログイン")}
              </button>
            )}
            {party.roomId && !party.connected && (
                  <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
                    <span>{connectionLabel}</span>
                    <button
                      className={partyButton}
                      disabled={party.busy}
                      onClick={party.refresh}
                    >
                      {t("다시 연결", "Reconnect", "再接続")}
                    </button>
                    {!snapshot && (
                      <button
                        className={partyButton}
                        disabled={party.busy}
                        onClick={() =>
                          confirmAction(
                            "leave",
                            t(
                              "파티에서 나갈까요?",
                              "Leave this party?",
                              "退出しますか？",
                            ),
                            `/${party.roomId}/leave`,
                            "POST",
                            undefined,
                            "leave",
                          )
                        }
                      >
                        {t("퇴장", "Leave", "退出")}
                      </button>
                    )}
                  </div>
            )}
            {party.loading && (
              <p role="status" className="text-sm">
                {t(
                  "참여 중인 방을 불러오는 중…",
                  "Restoring your room…",
                  "参加中の部屋を復元中…",
                )}
              </p>
            )}
            {party.roomId && !snapshot && !party.loading && (
              <button
                className={partyButton}
                disabled={party.busy}
                onClick={() => void party.refresh()}
              >
                {t("다시 불러오기", "Retry", "再試行")}
              </button>
            )}
            {!party.roomId && (
              <>
                {!party.token && (
                  <>
                    <button
                      type="button"
                      className={`${partyButton} w-full`}
                      disabled={party.status === "loading"}
                      onClick={() => void signIn("google")}
                    >
                      {t(
                        "로그인하고 참여하기",
                        "Sign in to join",
                        "ログインして参加",
                      )}
                    </button>
                    {loginRequired && (
                      <p
                        role="alert"
                        className="rounded-md border border-orange-300 bg-orange-50 p-2 text-xs font-semibold text-orange-800 dark:border-orange-800 dark:bg-orange-950 dark:text-orange-200"
                      >
                        {t(
                          "로그인 후 방을 만들거나 입장할 수 있습니다.",
                          "Sign in to create or join a room.",
                          "ログインすると部屋の作成・入室ができます。",
                        )}
                      </p>
                    )}
                  </>
                )}
                {!form ? (
                  <>
                    {chat.enabled && chat.receivedInvitations.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-xs font-bold text-orange-600 dark:text-orange-400">
                          {t("초대받은 파티", "Party invitations", "招待されたパーティー")}
                        </h3>
                        {chat.receivedInvitations.map((invitation) => (
                          <div
                            key={invitation.invitation_id}
                            className="rounded-lg border border-orange-300 bg-orange-50 p-3 dark:border-orange-700 dark:bg-orange-950/40"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="truncate text-sm font-bold">{invitation.party.name}</p>
                                <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">
                                  {invitation.inviter.nickname} · {invitation.party.member_count}/{invitation.party.max_members}
                                </p>
                              </div>
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  className={`${partyButton} !border-orange-400 !bg-orange-500 !text-white hover:!bg-orange-600 dark:!text-[#1e2124]`}
                                  disabled={chat.busy || !invitation.party.can_join}
                                  onClick={async () => {
                                    try {
                                      const accepted = await chat.acceptInvitation(invitation.invitation_id);
                                      party.activateRoom(accepted.room.id);
                                    } catch {
                                      // The chat error is shown in its panel and the invitation refreshes over WS.
                                    }
                                  }}
                                >
                                  {t("참가", "Join", "参加")}
                                </button>
                                <button
                                  type="button"
                                  className={partyButton}
                                  disabled={chat.busy}
                                  onClick={() => void chat.rejectInvitation(invitation.invitation_id).catch(() => undefined)}
                                >
                                  {t("거절", "Decline", "拒否")}
                                </button>
                              </div>
                            </div>
                            {!invitation.party.can_join && (
                              <p className="mt-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
                                {invitation.party.closed
                                  ? t("종료된 파티입니다.", "This party has closed.", "終了したパーティーです。")
                                  : invitation.party.is_locked
                                    ? t("현재 입장이 잠겨 있습니다.", "Joining is currently locked.", "現在参加がロックされています。")
                                    : t("현재 정원이 찼습니다.", "The party is currently full.", "現在満員です。")}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    <form
                      className="flex gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        setSubmittedSearch(search.trim());
                        setOffset(0);
                      }}
                    >
                      <input
                        aria-label={t(
                          "방 이름 검색",
                          "Search room name",
                          "部屋名を検索",
                        )}
                        placeholder={t(
                          "방 이름 검색",
                          "Search rooms",
                          "部屋を検索",
                        )}
                        className={partyInput}
                        value={search}
                        maxLength={60}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                      <button className={partyButton}>
                        {t("검색", "Search", "検索")}
                      </button>
                    </form>
                    <div className="flex justify-between gap-2">
                      <button
                        className={partyButton}
                        disabled={!party.mapId || party.busy}
                        onClick={() => {
                          if (party.token) setForm("create");
                          else setLoginRequired(true);
                        }}
                      >
                        {t("방 만들기", "Create room", "部屋を作成")}
                      </button>
                      <button
                        className={partyButton}
                        disabled={rooms.isFetching || party.mapLoading}
                        aria-label={t(
                          "방 목록 새로고침",
                          "Refresh rooms",
                          "部屋一覧を更新",
                        )}
                        onClick={() => void rooms.refetch()}
                      >
                        <RefreshCw className="h-4 w-4" />
                      </button>
                    </div>
                    {(rooms.isPending || party.mapLoading) && !error ? (
                      <p role="status" className="text-sm">
                        {t(
                          "방 목록을 불러오는 중…",
                          "Loading rooms…",
                          "部屋一覧を読み込み中…",
                        )}
                      </p>
                    ) : rooms.data?.rooms.length === 0 ? (
                      <p className="rounded-lg bg-gray-100 p-4 text-center text-sm text-gray-600 dark:bg-[#2a2d31] dark:text-gray-300">
                        {t(
                          "검색된 파티가 없습니다. 새 방을 만들어 보세요.",
                          "No rooms found. Create a room to get started.",
                          "部屋がありません。新しい部屋を作成してください。",
                        )}
                      </p>
                    ) : null}
                    <ul className="space-y-2">
                      {rooms.data?.rooms.map((room) => (
                        <li
                          key={room.id}
                          className="rounded-lg border border-gray-200 p-3 dark:border-[#3a3d41]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="break-words text-sm font-bold">
                                {room.name}
                              </p>
                              <p className="text-xs text-gray-500 dark:text-gray-400">
                                #{room.id.slice(0, 8)} · {room.member_count}/
                                {room.max_members} {t("참여", "joined", "参加")}
                              </p>
                            </div>
                            <button
                              className={partyButton}
                              disabled={party.busy}
                              onClick={() => {
                                if (party.token) setForm(room.id);
                                else setLoginRequired(true);
                              }}
                            >
                              {room.is_locked && (
                                <LockKeyhole className="h-3 w-3" />
                              )}
                              {t("입장", "Join", "入室")}
                            </button>
                          </div>
                          {(room.is_locked ||
                            room.member_count >= room.max_members) && (
                            <p className="mt-2 text-xs text-gray-600 dark:text-gray-300">
                              {t(
                                "신규 입장 불가 · 기존 참여자는 복원 가능",
                                "New joins unavailable · members can restore access",
                                "新規入室不可・参加済みの場合は復元可能",
                              )}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                    {rooms.data && rooms.data.total > 20 && (
                      <div className="flex items-center justify-between">
                        <button
                          className={partyButton}
                          disabled={offset === 0 || rooms.isFetching}
                          onClick={() => setOffset((v) => Math.max(0, v - 20))}
                        >
                          {t("이전", "Previous", "前へ")}
                        </button>
                        <span className="text-xs">
                          {offset / 20 + 1} / {Math.ceil(rooms.data.total / 20)}
                        </span>
                        <button
                          className={partyButton}
                          disabled={
                            offset + 20 >= rooms.data.total ||
                            offset >= 10000 ||
                            rooms.isFetching
                          }
                          onClick={() => setOffset((v) => v + 20)}
                        >
                          {t("다음", "Next", "次へ")}
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <PartyRoomForm
                    key={form}
                    party={party}
                    locale={locale}
                    joinId={form === "create" ? undefined : form}
                    onDone={() => setForm(null)}
                  />
                )}
              </>
            )}
            {snapshot && (
              <>
                <PartyPassword
                  key={`${snapshot.room.id}:${party.enteredPassword}`}
                  password={party.enteredPassword}
                  locale={locale}
                />
                <div>
                  <h3 className="break-words font-bold">
                    {snapshot.room.name}{" "}
                    <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                      #{snapshot.room.id.slice(0, 8)}
                    </span>
                  </h3>
                  <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">
                    {snapshot.room.member_count}/{snapshot.room.max_members}{" "}
                    {t("참여 중", "joined", "参加中")}
                    {snapshot.room.is_locked
                      ? ` · ${t("입장 잠김", "Locked", "入室ロック")}`
                      : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    className={partyButton}
                    disabled={party.busy || party.syncing}
                    onClick={() => {
                      party.setError(null);
                      void party.refresh();
                    }}
                  >
                    <RefreshCw className="h-3 w-3" />
                    {t("새로고침", "Refresh", "更新")}
                  </button>
                  {owner && (
                    <button
                      className={partyButton}
                      disabled={party.busy}
                      onClick={() =>
                        setForm(form === "settings" ? null : "settings")
                      }
                    >
                      {t("방 설정", "Room settings", "部屋設定")}
                    </button>
                  )}
                  <button
                    className={partyButton}
                    disabled={party.busy}
                    onClick={() =>
                      confirmAction(
                        "leave",
                        t(
                          "파티에서 나갈까요? 마지막 참여자라면 방이 종료되고 공유 그림이 모두 삭제됩니다.",
                          "Leave the party? If you are the last member, the room closes and all shared drawings are deleted.",
                          "退出しますか？最後の参加者の場合は部屋が終了し、共有描画がすべて削除されます。",
                        ),
                        `/${party.roomId}/leave`,
                        "POST",
                        undefined,
                        "leave",
                      )
                    }
                  >
                    {t("퇴장", "Leave", "退出")}
                  </button>
                </div>
                {owner && form === "settings" && (
                  <>
                    <PartyRoomForm
                      party={party}
                      locale={locale}
                      settings
                      onDone={() => setForm(null)}
                    />
                    <button
                      className={`${partyButton} !text-red-700 dark:!text-red-300`}
                      disabled={party.busy}
                      onClick={() =>
                        confirmAction(
                          "close",
                          t(
                            "모든 참여자의 파티를 종료할까요? 모든 지도와 층의 공유 그림도 삭제되며 되돌릴 수 없습니다.",
                            "Close this room for everyone? All shared drawings on every map and floor will be deleted. This cannot be undone.",
                            "全員のパーティーを終了しますか？全マップ・全階の共有描画が削除され、元に戻せません。",
                          ),
                          `/${party.roomId}`,
                          "DELETE",
                          undefined,
                          "leave",
                        )
                      }
                    >
                      {t("파티 종료", "Close room", "パーティー終了")}
                    </button>
                  </>
                )}
                <ul className="space-y-2">
                  {snapshot.members
                    .filter((m) => m.status === "joined")
                    .map((member) => (
                      <li
                        key={member.id}
                        className="flex flex-wrap items-center gap-2 text-xs"
                      >
                        <span
                          aria-hidden="true"
                          className="h-3 w-3 rounded-full border border-gray-500 ring-1 ring-gray-200 dark:ring-[#3a3d41]"
                          style={{
                            backgroundColor: /^#[0-9a-f]{6}$/i.test(
                              member.color,
                            )
                              ? member.color
                              : "#808080",
                          }}
                        />
                        <span className="min-w-0 flex-1 break-words leading-6">
                          <span
                            aria-label={
                              member.id === snapshot.me.id
                                ? `${member.nickname} (${t("나", "me", "自分")})`
                                : member.nickname
                            }
                            className={`font-semibold ${
                              member.id === snapshot.me.id
                                ? "text-orange-600 dark:text-orange-400"
                                : ""
                            }`}
                          >
                            {member.nickname}
                          </span>
                          <span className="font-medium text-gray-700 dark:text-gray-300">
                            {" · "}
                            {(() => {
                              const viewed = party.viewMaps.find(
                                (v) => v.data.member_id === member.id,
                              )?.data;
                              if (!viewed)
                                return t(
                                    "보고 있는 지도 미확인",
                                    "Viewing map unknown",
                                    "閲覧中のマップは未確認",
                                  );
                              const viewedMap =
                                viewed.map[`name_${locale}`] ||
                                viewed.map.name_en ||
                                viewed.map.id;
                              const viewedFloor =
                                viewed.floor[`name_${locale}`] ||
                                viewed.floor.name_en ||
                                viewed.floor.id;
                              const shortFloor = viewedFloor.startsWith(
                                viewedMap,
                              )
                                ? viewedFloor
                                    .slice(viewedMap.length)
                                    .replace(/^[\s·\-–—:]+/, "")
                                : viewedFloor;
                              return shortFloor
                                ? `${viewedMap} · ${shortFloor}`
                                : viewedMap;
                            })()}
                          </span>
                          <span className="ml-1 inline-block rounded bg-gray-200 px-1 py-0.5 text-[10px] leading-none text-gray-700 dark:bg-[#34383e] dark:text-gray-200">
                            {party.connected &&
                            snapshot.presence.online_member_ids.includes(
                              member.id,
                            )
                              ? t("온라인", "Online", "オンライン")
                              : t("오프라인", "Offline", "オフライン")}
                          </span>
                        </span>
                        {member.role === "owner" && (
                          <Crown
                            aria-label={t("방장", "Owner", "リーダー")}
                            className="h-4 w-4 text-orange-600 dark:text-orange-400"
                          />
                        )}
                        {owner && member.id !== snapshot.me.id && (
                          <>
                            <button
                              className={partyButton}
                              disabled={party.busy}
                              aria-label={`${member.nickname} ${t("방장 양도", "transfer ownership", "リーダーを譲る")}`}
                              onClick={() =>
                                confirmAction(
                                  "transfer",
                                  t(
                                    `${member.nickname}님에게 방장을 양도할까요?`,
                                    `Transfer ownership to ${member.nickname}?`,
                                    `${member.nickname}にリーダーを譲りますか？`,
                                  ),
                                  `/${party.roomId}/owner`,
                                  "POST",
                                  { member_id: member.id },
                                )
                              }
                            >
                              {t("양도", "Transfer", "譲渡")}
                            </button>
                            <button
                              className={partyButton}
                              disabled={party.busy}
                              aria-label={`${member.nickname} ${t("강퇴", "kick", "退出させる")}`}
                              onClick={() =>
                                confirmAction(
                                  "kick",
                                  t(
                                    `${member.nickname}님을 강퇴할까요? 재입장할 수 없습니다.`,
                                    `Remove ${member.nickname}? They cannot rejoin.`,
                                    `${member.nickname}を退出させますか？再入室できなくなります。`,
                                  ),
                                  `/${party.roomId}/members/${member.id}/kick`,
                                  "POST",
                                )
                              }
                            >
                              {t("강퇴", "Kick", "退出")}
                            </button>
                          </>
                        )}
                      </li>
                    ))}
                </ul>
                {owner && snapshot.members.some((member) => member.status === "kicked") && <details className="rounded-lg border border-gray-200 p-3 dark:border-[#3a3d41]">
                  <summary className="cursor-pointer text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500">{t("강퇴된 참여자", "Kicked members", "退出処分のメンバー")}</summary>
                  <ul className="mt-3 space-y-2">{snapshot.members.filter((member) => member.status === "kicked").map((member) => <li key={member.id} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-sm font-semibold">{member.nickname}</span>
                    <button type="button" disabled={party.busy} className={partyButton} aria-label={`${member.nickname} ${t("강퇴 해제", "remove kick", "退出処分を解除")}`} onClick={() => confirmAction("unkick", t(`${member.nickname}님의 강퇴를 해제할까요? 해제 후 새 초대나 비밀번호로 다시 입장할 수 있습니다. 자동으로 참가하지는 않습니다.`, `Remove the kick for ${member.nickname}? They can accept a new invitation or rejoin with the password. They will not automatically rejoin.`, `${member.nickname}さんの退出処分を解除しますか？新しい招待やパスワードで再参加できます。自動では再参加しません。`), `/${party.roomId}/members/${member.id}/kick`, "DELETE")}>{t("강퇴 해제", "Remove kick", "解除")}</button>
                  </li>)}</ul>
                </details>}
                {chat.enabled && <PartyChatSection roomId={snapshot.room.id} locale={locale} />}
                <details>
                  <summary className="cursor-pointer rounded py-1 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500">
                    {t(
                      "내 닉네임·색상 변경",
                      "Edit my nickname/color",
                      "自分の名前・色を変更",
                    )}
                  </summary>
                  <div className="mt-2">
                    <PartyMemberForm
                      key={snapshot.me.id}
                      party={party}
                      locale={locale}
                    />
                  </div>
                </details>
                <PartyLiveControls
                  party={party}
                  locale={locale}
                  floors={floors}
                />
                <div className="border-t border-gray-200 pt-3 dark:border-[#3a3d41]">
                    <h3 className="mb-2 text-sm font-bold">
                      {t("공유 마커", "Shared markers", "共有マーカー")} (
                      {visibleMarkers.length}/200)
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      <button
                        className={partyButton}
                        disabled={
                          party.busy ||
                          !activeFloorId ||
                          snapshot.markers.length >= 200
                        }
                        aria-pressed={party.placing}
                        onClick={() => {
                          party.setError(null);
                          party.setPoint(null);
                          party.setEditingId(null);
                          if (party.placing) party.setPlacing(false);
                          else onPlace();
                        }}
                      >
                        <MapPin className="h-3 w-3" />
                        {party.placing
                          ? t(
                              "위치 선택 취소",
                              "Cancel placement",
                              "位置選択を取消",
                            )
                          : t(
                              "지도에 마커 추가",
                              "Place on map",
                              "マップに追加",
                            )}
                      </button>
                      <button
                        className={partyButton}
                        disabled={
                          party.busy ||
                          !activeFloorId ||
                          snapshot.markers.length >= 200
                        }
                        onClick={() => {
                          party.setError(null);
                          party.setPlacing(false);
                          party.setEditingId(null);
                          party.setPoint({
                            floor_id: activeFloorId,
                            x: 0,
                            z: 0,
                          });
                        }}
                      >
                        {t("좌표 입력", "Enter coordinates", "座標を入力")}
                      </button>
                    </div>
                    {party.placing && (
                      <p
                        role="status"
                        className="mt-2 text-xs font-semibold text-orange-700 dark:text-orange-300"
                      >
                        {t(
                          "지도의 빈 곳을 클릭하거나 터치하세요.",
                          "Click or tap an empty point on the map.",
                          "マップの空いている場所をタップしてください。",
                        )}
                      </p>
                    )}
                    {(party.point || canEdit) && (
                      <div
                        ref={markerFormRef}
                        className="mt-3 rounded-lg border border-orange-300 p-3 dark:border-orange-800"
                      >
                        <h4 className="mb-3 text-sm font-bold">
                          {canEdit
                            ? t(
                                "공유 마커 수정",
                                "Edit shared marker",
                                "共有マーカーを編集",
                              )
                            : t(
                                "공유 마커 추가",
                                "Add shared marker",
                                "共有マーカーを追加",
                              )}
                        </h4>
                        <PartyMarkerForm
                          key={
                            selectedMarker?.id ??
                            `${party.point?.floor_id}:${party.point?.x}:${party.point?.z}`
                          }
                          party={party}
                          locale={locale}
                          floors={floors}
                          marker={canEdit ? selectedMarker : undefined}
                        />
                      </div>
                    )}
                    {selectedMarker && !canEdit && (
                      <p className="mt-2 text-xs text-gray-600 dark:text-gray-300">
                        {t(
                          "작성자와 방장만 수정할 수 있습니다.",
                          "Only the author and owner can edit this marker.",
                          "作成者とリーダーのみ編集できます。",
                        )}
                      </p>
                    )}
                    {visibleMarkers.length === 0 && (
                      <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                        {t(
                          "아직 공유 마커가 없습니다.",
                          "No shared markers yet.",
                          "共有マーカーはまだありません。",
                        )}
                      </p>
                    )}
                    <ul className="mt-3 space-y-2">
                      {visibleMarkers.map((marker) => {
                        const author = snapshot.members.find(
                          (m) => m.id === marker.created_by_member_id,
                        );
                        const editable =
                          owner ||
                          marker.created_by_member_id === snapshot.me.id;
                        const floor = floors.find(
                          (f) => f.id === marker.floor_id,
                        );
                        return (
                          <li
                            key={marker.id}
                            className="rounded-md bg-gray-100 p-2 dark:bg-[#2a2d31]"
                          >
                            <button
                              className="w-full break-words rounded text-left text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                              onClick={() => onFocus(marker)}
                            >
                              {marker.label || t("마커", "Marker", "マーカー")}{" "}
                              ·{" "}
                              {t(
                                {
                                  normal: "일반",
                                  danger: "위험",
                                  rally: "집결",
                                  target: "목표",
                                }[marker.marker_type],
                                marker.marker_type,
                                {
                                  normal: "通常",
                                  danger: "危険",
                                  rally: "集合",
                                  target: "目標",
                                }[marker.marker_type],
                              )}
                              <span className="mt-1 block font-medium text-gray-500 dark:text-gray-400">
                                {author?.nickname ??
                                  t(
                                    "이전 참여자",
                                    "Former member",
                                    "以前の参加者",
                                  )}{" "}
                                · {floor?.[`name_${locale}`] ?? marker.floor_id}
                              </span>
                            </button>
                            {editable && (
                              <div className="mt-2 flex gap-2">
                                <button
                                  className={partyButton}
                                  disabled={party.busy}
                                  onClick={() => {
                                    party.setError(null);
                                    party.setPoint(null);
                                    party.setPlacing(false);
                                    party.setEditingId(marker.id);
                                  }}
                                >
                                  {t("수정", "Edit", "編集")}
                                </button>
                                <button
                                  className={partyButton}
                                  disabled={party.busy}
                                  onClick={() =>
                                    void party.run(
                                      `/${party.roomId}/markers/${marker.id}?version=${marker.version}`,
                                      "DELETE",
                                    )
                                  }
                                >
                                  {t("삭제", "Delete", "削除")}
                                </button>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
              </>
            )}
          </div>
        </section>
      )}
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={party.open}
        onClick={() => party.setOpen(!party.open)}
        className="pointer-events-auto relative order-first mb-2 inline-flex h-9 w-[7.5rem] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-300 bg-white px-2 text-sm font-bold leading-none text-gray-800 shadow-lg transition hover:bg-orange-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-[#3a3d41] dark:bg-[#1f2124] dark:text-gray-100 dark:hover:bg-[#2a2d31]"
      >
        <Users className="h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
        <span className="shrink-0">{t("파티", "Party", "パーティー")}</span>
        {chat.enabled && chat.invitationCount > 0 && <span aria-label={t(`받은 파티 초대 ${chat.invitationCount}개`, `${chat.invitationCount} party invitations`, `パーティー招待 ${chat.invitationCount}件`)} className="absolute -right-1 -top-1 min-w-5 rounded-full bg-orange-600 px-1 py-0.5 text-center text-xs leading-none text-white dark:bg-orange-400 dark:text-gray-950">{chat.invitationCount}</span>}
        {snapshot && (
          <span className="shrink-0 rounded bg-orange-100 px-1.5 py-1 text-xs leading-none tabular-nums text-orange-800 dark:bg-orange-950 dark:text-orange-200">
            {snapshot.room.member_count}/{snapshot.room.max_members}
          </span>
        )}
      </button>
    </div>
  );
}
