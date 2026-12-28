import { useEffect, useMemo, useState } from "react";
import type { DrawingStroke } from "@/types/api/live-map-drawing";
import type { LiveMapFloor } from "@/types/api/live-map";
import type { LiveMapPartyController } from "../party/use-live-map-party";
import { PartyApiError } from "../party/api";
import type { LiveMapDrawingMode } from "./live-map-canvas";
import { usePersonalDrawing } from "./use-personal-drawing";

const empty: DrawingStroke[] = [];

export function useMapDrawing(
  party: LiveMapPartyController,
  floor: LiveMapFloor | undefined,
) {
  const { roomId, token, connected, snapshot, drawings, account } = party;
  const mapId = floor?.map_id;
  const floorId = floor?.id;
  const personal = usePersonalDrawing(
    account ?? null,
    token,
    mapId,
    floorId,
    !roomId && party.roomReady,
  );
  const scope = roomId ? JSON.stringify([account, roomId, mapId, floorId]) : personal.key;
  const [hiddenRoom, setHiddenRoom] = useState<string | null>(null);
  const hidden = !!roomId && hiddenRoom === roomId;
  const [mode, setMode] = useState<LiveMapDrawingMode>("hand");
  const [clearScope, setClearScope] = useState<string | null>(null);
  const [limitScope, setLimitScope] = useState<string | null>(null);

  useEffect(() => {
    setMode("hand");
    setClearScope(null);
    setLimitScope(null);
  }, [scope]);

  useEffect(() => {
    setHiddenRoom(null);
  }, [roomId, account]);

  const shared = useMemo(
    () => drawings.filter((stroke) => stroke.map_id === mapId && stroke.floor_id === floorId),
    [drawings, mapId, floorId],
  );
  const last = shared.at(-1);
  const author = snapshot?.members.find((member) => member.id === last?.created_by_member_id);
  const strokes = roomId ? shared : personal.strokes;
  const editable = !!floor && !hidden && (roomId ? connected && !!snapshot : personal.canEdit);
  const roomLimit =
    party.drawingError instanceof PartyApiError && party.drawingError.code === "ROOM_DRAWING_LIMIT";
  const limit = limitScope === scope || (roomId ? roomLimit : personal.status === "limit");
  const count = roomId ? drawings : strokes;
  const pointCount = useMemo(
    () => count.reduce((total, stroke) => total + stroke.points.length, 0),
    [count],
  );
  const canAdd = editable && count.length < 1000 && pointCount < 20000;

  function add(stroke: DrawingStroke) {
    if (!editable) return;
    if (!canAdd || pointCount + stroke.points.length > 20000) {
      setLimitScope(scope);
      return;
    }
    setLimitScope(null);
    if (roomId && mapId && floorId) {
      party.editDrawing({
        type: "add",
        map_id: mapId,
        floor_id: floorId,
        stroke: { ...stroke, id: crypto.randomUUID() },
      });
    } else {
      personal.change([...strokes, stroke]);
    }
  }

  function undo() {
    if (!editable || !strokes.length) return;
    setLimitScope(null);
    if (roomId && last) party.editDrawing({ type: "undo", id: last.id });
    else personal.change(strokes.slice(0, -1));
  }

  function clear() {
    if (!editable || clearScope !== scope) return;
    setClearScope(null);
    setLimitScope(null);
    if (roomId) party.editDrawing({ type: "clear" });
    else personal.change([]);
  }

  return {
    scope,
    mode: canAdd ? mode : ("hand" as const),
    setMode,
    strokes: hidden ? empty : strokes,
    add,
    undo,
    clear,
    editable,
    canAdd,
    canClear: editable && count.length > 0,
    clearOpen: clearScope === scope,
    setClearOpen: (open: boolean) => setClearScope(open ? scope : null),
    hidden,
    toggleHidden: () => {
      setHiddenRoom(hidden ? null : roomId);
      setMode("hand");
    },
    author: author?.nickname,
    roomId,
    pending: party.drawingPending,
    failed: !!party.drawingError,
    limit: limit || (editable && !canAdd),
    personal,
  };
}

export type MapDrawing = ReturnType<typeof useMapDrawing>;
