import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { PartyDrawing } from "@/types/api/live-map-drawing";
import type { PartySnapshotV3 } from "@/types/api/live-map-party";
import { editPartyDrawing, PartyApiError, type PartyDrawingEdit } from "./api";

interface PendingEdit {
  edit: PartyDrawingEdit;
  acknowledged: boolean;
}

function applyEdits(snapshot: PartySnapshotV3, pending: PendingEdit[]) {
  let drawings = snapshot.drawings ?? [];
  for (const { edit } of pending) {
    if (edit.type === "clear") drawings = [];
    if (edit.type === "undo") drawings = drawings.filter((stroke) => stroke.id !== edit.id);
    if (edit.type === "add" && !drawings.some((stroke) => stroke.id === edit.stroke.id)) {
      drawings = [
        ...drawings,
        {
          ...edit.stroke,
          map_id: edit.map_id,
          floor_id: edit.floor_id,
          room_id: snapshot.room.id,
          created_by_member_id: snapshot.me.id,
        },
      ];
    }
  }
  return drawings;
}

function reflected(edit: PartyDrawingEdit, drawings: PartyDrawing[]) {
  if (edit.type === "clear") return drawings.length === 0;
  if (edit.type === "undo") return !drawings.some((stroke) => stroke.id === edit.id);
  return drawings.some((stroke) => stroke.id === edit.stroke.id);
}

export function usePartyDrawing(
  scope: string,
  snapshot: PartySnapshotV3 | undefined,
  token: string | undefined,
  sync: () => void,
) {
  const [pending, setPending] = useState<PendingEdit[]>([]);
  const [error, setError] = useState<Error | null>(null);
  const queue = useRef(Promise.resolve());
  const activeScope = useRef(scope);
  const latest = useRef(snapshot);
  const current = useRef({ token, sync });

  useLayoutEffect(() => {
    activeScope.current = scope;
    queue.current = Promise.resolve();
    setPending([]);
    setError(null);
    return () => {
      activeScope.current = "";
    };
  }, [scope]);

  useLayoutEffect(() => {
    current.current = { token, sync };
    latest.current = snapshot;
    if (!snapshot) return;
    // A snapshot can arrive before the HTTP response. Keep only edits still in flight.
    setPending((items) =>
      items.some(({ acknowledged }) => acknowledged)
        ? items.filter(({ acknowledged }) => !acknowledged)
        : items,
    );
  }, [snapshot, token, sync]);

  const drawings = useMemo(() => (snapshot ? applyEdits(snapshot, pending) : []), [snapshot, pending]);

  function editDrawing(edit: PartyDrawingEdit) {
    if (!token || !snapshot) return;
    const roomId = snapshot.room.id;
    setError(null);
    setPending((items) => [...items, { edit, acknowledged: false }]);
    queue.current = queue.current.then(async () => {
      if (scope !== activeScope.current) return;
      try {
        try {
          await editPartyDrawing(roomId, current.current.token ?? token, edit);
        } catch (failure) {
          // A lost response can be retried with exactly the same stroke ID.
          if (
            edit.type !== "add" ||
            scope !== activeScope.current ||
            (failure instanceof PartyApiError && failure.status < 500)
          ) {
            throw failure;
          }
          await editPartyDrawing(roomId, current.current.token ?? token, edit);
        }
        if (scope !== activeScope.current) return;
        const confirmed = reflected(edit, latest.current?.drawings ?? []);
        setPending((items) =>
          items.flatMap((item) =>
            item.edit !== edit ? [item] : confirmed ? [] : [{ edit, acknowledged: true }],
          ),
        );
        if (!confirmed) current.current.sync();
      } catch (failure) {
        if (scope !== activeScope.current) return;
        setPending((items) => items.filter((item) => item.edit !== edit));
        setError(failure instanceof Error ? failure : new Error("NETWORK_ERROR"));
        current.current.sync();
      }
    });
  }

  return { drawings, editDrawing, drawingError: error, drawingPending: pending.length > 0 };
}
