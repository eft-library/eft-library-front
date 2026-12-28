import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Eraser, Eye, EyeOff, Hand, RotateCcw, Trash2 } from "lucide-react";
import { ModalDialog } from "@/components/ui/modal-dialog";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils/class-name";
import type { DrawingStroke } from "@/types/api/live-map-drawing";
import type { LiveMapFloor } from "@/types/api/live-map";
import { partyText } from "../party/copy";
import { drawStrokes } from "./draw-strokes";
import { copyByLocale } from "./live-map-copy";
import type { MapDrawing } from "./use-map-drawing";

const toolButton =
  "flex h-9 min-w-0 items-center justify-center rounded-md border border-line text-muted-foreground transition hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 disabled:cursor-not-allowed disabled:opacity-45";
const actionButton =
  "rounded-md px-3 py-2 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400";
const primaryButton = "bg-orange-500 text-gray-950 hover:bg-orange-400";

function DrawingPreview({ floor, strokes }: { floor: LiveMapFloor; strokes: DrawingStroke[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || !floor.map_bounds) return;
    const [[south, west], [north, east]] = floor.map_bounds;
    const scale = Math.min(canvas.width / (east - west), canvas.height / (north - south));
    context.clearRect(0, 0, canvas.width, canvas.height);
    drawStrokes(
      context,
      strokes,
      ({ lat, lng }) => ({
        x: canvas.width / 2 + (lng - (west + east) / 2) * scale,
        y: canvas.height / 2 - (lat - (north + south) / 2) * scale,
      }),
      Math.log2(scale),
    );
  }, [floor, strokes]);

  return (
    <div className="relative overflow-hidden rounded-md bg-surface-elevated">
      {floor.image && <Image src={floor.image} alt="" fill unoptimized className="object-contain" />}
      <canvas ref={ref} width={480} height={360} className="relative w-full" />
    </div>
  );
}

export function DrawingToolbar({
  drawing,
  floor,
  locale,
}: {
  drawing: MapDrawing;
  floor: LiveMapFloor;
  locale: Locale;
}) {
  const t = (ko: string, en: string, ja: string) => partyText(locale, ko, en, ja);
  const copy = copyByLocale[locale];
  const { roomId, personal, mode, setMode } = drawing;
  const [compare, setCompare] = useState(false);
  const undoLabel = drawing.author ? `${copy.undoDrawing} · ${drawing.author}` : copy.undoDrawing;
  const clearLabel = roomId
    ? t("전체 지우기", "Clear all", "すべて消去")
    : t("현재 층 지우기", "Clear this floor", "この階を消去");
  const hideLabel = drawing.hidden
    ? t("다시 보이기", "Show drawings", "再表示")
    : t("숨기기", "Hide drawings", "非表示");
  const status = {
    loading: t("불러오는 중", "Loading", "読み込み中"),
    guest: t(
      "로그인하면 메모가 저장됩니다",
      "Sign in to save notes",
      "ログインするとメモを保存できます",
    ),
    saving: t("저장 중", "Saving", "保存中"),
    saved: t("저장됨", "Saved", "保存済み"),
    failed: personal.canEdit
      ? t("저장 실패", "Save failed", "保存失敗")
      : t("불러오기 실패", "Load failed", "読み込み失敗"),
    limit: "",
    conflict: t("저장 충돌", "Save conflict", "保存の競合"),
  };
  const limitText = roomId
    ? t(
        "방 전체 한도에 도달했습니다. 선 1,000개 또는 좌표 20,000개까지 공유할 수 있어요.",
        "Room limit reached. You can share up to 1,000 strokes and 20,000 points.",
        "部屋の上限に達しました。線は1,000本、座標は20,000点まで共有できます。",
      )
    : t(
        "현재 층에 선 1,000개, 좌표 20,000개까지 저장할 수 있어요.",
        "Each floor can store up to 1,000 strokes and 20,000 points.",
        "各階に線1,000本、座標20,000点まで保存できます。",
      );
  const conflictTitle = t(
    "유지할 메모를 선택하세요",
    "Choose which note to keep",
    "残すメモを選択してください",
  );

  return (
    <div className="absolute left-0 top-11 w-64 max-w-[calc(100cqw-5rem)] space-y-2 rounded-lg border border-line bg-surface p-2 text-xs text-foreground shadow-xl @min-[32rem]:left-auto @min-[32rem]:right-0">
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="flex items-center gap-1.5 font-bold">
          {roomId && (
            <span
              className={cn("size-2 rounded-full", drawing.editable ? "bg-emerald-500" : "bg-gray-400")}
            />
          )}
          {roomId
            ? t("파티 전체에 공유 중", "Shared with party", "パーティー全員に共有中")
            : t("개인 메모", "Personal note", "個人メモ")}
        </span>
        {roomId ? (
          <button
            type="button"
            onClick={drawing.toggleHidden}
            className="flex items-center gap-1 rounded px-1 py-1.5 font-bold text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-orange-400"
          >
            {drawing.hidden ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
            {hideLabel}
          </button>
        ) : (
          <span role="status" className="text-muted-foreground">
            {personal.status !== "guest" && status[personal.status]}
          </span>
        )}
      </div>
      <div className="grid grid-cols-6 gap-1.5">
        {(["hand", "red", "blue", "erase"] as const).map((tool) => {
          const label = { hand: copy.panMap, red: copy.redPen, blue: copy.bluePen, erase: copy.eraser }[
            tool
          ];
          return (
            <button
              key={tool}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={mode === tool}
              disabled={tool !== "hand" && !drawing.canAdd}
              onClick={() => setMode(tool)}
              className={cn(
                toolButton,
                mode === tool &&
                  "border-orange-500 bg-orange-500/15 text-foreground ring-1 ring-orange-500",
              )}
            >
              {tool === "hand" ? (
                <Hand className="size-4" />
              ) : tool === "erase" ? (
                <Eraser className="size-4" />
              ) : (
                <span
                  className={cn("size-4 rounded-full", tool === "red" ? "bg-red-500" : "bg-blue-500")}
                />
              )}
            </button>
          );
        })}
        <button
          type="button"
          title={undoLabel}
          aria-label={undoLabel}
          disabled={!drawing.editable || !drawing.strokes.length}
          onClick={drawing.undo}
          className={toolButton}
        >
          <RotateCcw className="size-4" />
        </button>
        <button
          type="button"
          title={clearLabel}
          aria-label={clearLabel}
          disabled={!drawing.canClear}
          onClick={() => drawing.setClearOpen(true)}
          className={cn(toolButton, "enabled:hover:text-red-600 dark:enabled:hover:text-red-400")}
        >
          <Trash2 className="size-4" />
        </button>
      </div>
      {roomId && !drawing.hidden && !drawing.editable && (
        <p role="status" className="px-1 text-muted-foreground">
          {t("파티 연결 대기 중", "Waiting for party connection", "パーティー接続待ち")}
        </p>
      )}
      {roomId && drawing.pending && (
        <p role="status" className="px-1 text-muted-foreground">
          {t("공유 중", "Sending", "送信中")}
        </p>
      )}
      {roomId && drawing.failed && !drawing.limit && (
        <p role="alert" className="px-1 text-red-700 dark:text-red-300">
          {t(
            "변경 사항을 공유하지 못했습니다. 다시 시도해 주세요.",
            "Could not share your changes. Try again.",
            "変更を共有できませんでした。再試行してください。",
          )}
        </p>
      )}
      {drawing.limit && (
        <p role="alert" className="px-1 leading-5 text-red-700 dark:text-red-300">
          {limitText}
        </p>
      )}
      {!roomId && personal.status === "guest" && (
        <p className="px-1 text-muted-foreground">{status.guest}</p>
      )}
      {!roomId && personal.status !== "guest" && !personal.stored && (
        <p role="alert" className="px-1 text-red-700 dark:text-red-300">
          {t(
            "브라우저에 임시 저장할 수 없습니다. 저장이 끝날 때까지 기다려 주세요.",
            "Local storage is unavailable. Wait for the save to finish.",
            "一時保存できません。保存が完了するまでお待ちください。",
          )}
        </p>
      )}
      {!roomId && personal.status === "failed" && (
        <button
          type="button"
          className="w-full rounded bg-surface-elevated p-2 font-bold hover:text-orange-600 dark:hover:text-orange-300"
          onClick={personal.retry}
        >
          {t("다시 시도", "Retry", "再試行")}
        </button>
      )}
      {!roomId && personal.remote && (
        <button
          type="button"
          className="w-full rounded bg-surface-elevated p-2 font-bold hover:text-orange-600 dark:hover:text-orange-300"
          onClick={() => setCompare(true)}
        >
          {t("메모 비교하기", "Compare notes", "メモを比較")}
        </button>
      )}

      {drawing.clearOpen && (
        <ModalDialog
          label={clearLabel}
          role="alertdialog"
          descriptionId="clear-drawing-dialog-description"
          onDismiss={() => drawing.setClearOpen(false)}
          dismissOnBackdrop
          className="max-w-sm"
        >
          <h2 className="font-black">{clearLabel}</h2>
          <p
            id="clear-drawing-dialog-description"
            className="mt-2 text-sm leading-6 text-muted-foreground"
          >
            {roomId
              ? t(
                  "이 방의 모든 지도와 층에서 파티원 전체의 그림을 삭제할까요? 되돌릴 수 없습니다.",
                  "Delete everyone’s drawings on every map and floor in this room? This cannot be undone.",
                  "この部屋の全マップ・全階にある全員の描画を削除しますか？元に戻せません。",
                )
              : copy.clearDrawingConfirm}
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => drawing.setClearOpen(false)}
              className={cn(actionButton, "hover:bg-surface-elevated")}
            >
              {copy.cancel}
            </button>
            <button
              type="button"
              disabled={!drawing.canClear}
              onClick={drawing.clear}
              className={cn(actionButton, "bg-red-600 text-white hover:bg-red-700 disabled:opacity-50")}
            >
              {clearLabel}
            </button>
          </div>
        </ModalDialog>
      )}

      {compare && personal.remote && (
        <ModalDialog label={conflictTitle} onDismiss={() => setCompare(false)} className="max-w-xl">
          <h2 className="text-base font-black">{conflictTitle}</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {t(
              "다른 기기에서 메모가 변경되었습니다. 선택한 메모로 현재 층을 덮어씁니다.",
              "The note changed on another device. Your choice will replace the note for this floor.",
              "別の端末でメモが変更されました。選択したメモでこの階のメモを上書きします。",
            )}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {[personal.strokes, personal.remote.strokes].map((strokes, index) => (
              <div key={index} className="space-y-2">
                <p className="font-bold">
                  {index === 0
                    ? t("이 기기의 메모", "This device", "この端末")
                    : t("서버에 저장된 메모", "Saved on server", "サーバー保存済み")}
                </p>
                <DrawingPreview floor={floor} strokes={strokes} />
                <button
                  type="button"
                  className={cn(actionButton, primaryButton, "w-full")}
                  onClick={() => {
                    setCompare(false);
                    personal.resolve(index === 0);
                  }}
                >
                  {index === 0
                    ? t("내 작업 유지", "Keep mine", "自分のメモを残す")
                    : t("서버 메모 유지", "Keep server note", "サーバーのメモを残す")}
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            autoFocus
            className={cn(actionButton, "mt-3 hover:bg-surface-elevated")}
            onClick={() => setCompare(false)}
          >
            {copy.cancel}
          </button>
        </ModalDialog>
      )}
    </div>
  );
}
