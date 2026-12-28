import { useEffect, useRef, useState } from "react";
import { AuthenticatedApiError } from "@/lib/api/auth-client";
import { getLiveMapDrawingEndpoint } from "@/lib/config/api-endpoints";
import type { DrawingStroke, PersonalDrawing } from "@/types/api/live-map-drawing";
import { getPersonalDrawing, savePersonalDrawing } from "../api";

type Draft = Pick<PersonalDrawing, "strokes" | "version">;
type Status = "loading" | "saving" | "saved" | "failed" | "limit" | "conflict" | "guest";

interface DrawingState {
  key: string;
  strokes: DrawingStroke[];
  status: Status;
  remote?: PersonalDrawing;
  canEdit: boolean;
  stored: boolean;
}

// A floor can be reopened before its previous PUT finishes.
const writes = new Map<string, Promise<void>>();
const drafts = new Map<string, Draft>();
const empty: DrawingStroke[] = [];

function sameStrokes(a: DrawingStroke[], b: DrawingStroke[]) {
  return (
    a.length === b.length &&
    a.every((stroke, index) => {
      const other = b[index];
      return (
        stroke.color === other.color &&
        stroke.width === other.width &&
        stroke.erase === other.erase &&
        stroke.zoom === other.zoom &&
        (stroke.layer_id ?? null) === (other.layer_id ?? null) &&
        stroke.points.length === other.points.length &&
        stroke.points.every(
          (point, i) => point.lat === other.points[i].lat && point.lng === other.points[i].lng,
        )
      );
    })
  );
}

function readDraft(key: string): Draft | undefined {
  if (drafts.has(key)) return drafts.get(key);
  try {
    const value = localStorage.getItem(key);
    if (!value) return;
    const draft = JSON.parse(value) as Draft;
    if (
      Number.isSafeInteger(draft.version) &&
      draft.version >= 0 &&
      Array.isArray(draft.strokes) &&
      draft.strokes.every(
        (stroke) =>
          Array.isArray(stroke?.points) &&
          stroke.points.every((point) => Number.isFinite(point?.lat) && Number.isFinite(point?.lng)) &&
          Number.isFinite(stroke.zoom) &&
          Number.isFinite(stroke.width) &&
          typeof stroke.color === "string" &&
          typeof stroke.erase === "boolean",
      )
    ) {
      return draft;
    }
  } catch {
    // Private browsing can disable storage.
  }
}

function persist(key: string, draft: Draft) {
  drafts.set(key, draft);
  try {
    localStorage.setItem(key, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

function discard(key: string, draft: Draft) {
  drafts.delete(key);
  try {
    // Another tab may have written a different draft while this PUT was pending.
    if (localStorage.getItem(key) === JSON.stringify(draft)) localStorage.removeItem(key);
  } catch {
    // The next GET reconciles any retained copy.
  }
}

interface Actions {
  change: (strokes: DrawingStroke[]) => void;
  retry: () => void;
  resolve: (useLocal: boolean) => void;
}

export function usePersonalDrawing(
  account: string | null,
  token: string | undefined,
  mapId: string | undefined,
  floorId: string | undefined,
  enabled: boolean,
) {
  const key =
    enabled && mapId && floorId
      ? `live-map-drawing:v3:${JSON.stringify([account, mapId, floorId])}`
      : "";
  const [state, setState] = useState<DrawingState>();
  const actions = useRef<Actions | null>(null);
  const guest = useRef(new Map<string, DrawingStroke[]>());

  useEffect(() => {
    if (!key || !mapId || !floorId) return;
    if (!account) {
      const change = (strokes: DrawingStroke[]) => {
        guest.current.set(key, strokes);
        setState({ key, strokes, status: "guest", canEdit: true, stored: false });
      };
      change(guest.current.get(key) ?? []);
      actions.current = { change, retry: () => {}, resolve: () => {} };
      return () => {
        actions.current = null;
      };
    }

    const path = getLiveMapDrawingEndpoint(mapId, floorId);
    let active = true;
    let timer: number | undefined;
    let draft: Draft | undefined;
    let remote: PersonalDrawing | undefined;
    let version = 0;
    let strokes: DrawingStroke[] = [];
    let ready = false;
    let stored = true;
    let saving = false;
    let loading = false;

    function show(status: Status) {
      if (active) setState({ key, strokes, status, remote, canEdit: ready && !remote, stored });
    }

    async function load() {
      if (loading || !token) return;
      loading = true;
      ready = false;
      show("loading");
      try {
        while (writes.has(key)) await writes.get(key);
        if (!active) return;
        draft ??= readDraft(key);
        strokes = draft?.strokes ?? [];
        show("loading");
        const current = await getPersonalDrawing(path, token);
        if (!active) return;
        ready = true;
        version = current.version;
        if (draft && sameStrokes(current.strokes, draft.strokes)) {
          discard(key, draft);
          draft = undefined;
          stored = true;
        }
        if (!draft) {
          strokes = current.strokes;
          show("saved");
        } else if (draft.version !== version) {
          remote = current;
          show("conflict");
        } else {
          flush();
        }
      } catch {
        show("failed");
      } finally {
        loading = false;
      }
    }

    function flush() {
      window.clearTimeout(timer);
      timer = undefined;
      if (!draft || !token || !ready || remote || saving) return;
      const sent = draft;
      saving = true;
      show("saving");
      const write = savePersonalDrawing(path, token, sent.version, sent.strokes)
        .then((result) => {
          version = result.version;
          if (draft === sent) {
            discard(key, sent);
            draft = undefined;
            stored = true;
            show("saved");
          } else if (draft) {
            draft = { version, strokes: draft.strokes };
            stored = persist(key, draft);
          }
        })
        .catch((error: unknown) => {
          if (error instanceof AuthenticatedApiError && error.status === 409) {
            ready = false;
            if (active) void load();
          } else {
            show(error instanceof AuthenticatedApiError && error.status === 422 ? "limit" : "failed");
          }
        })
        .finally(() => {
          writes.delete(key);
          saving = false;
          if (draft && draft.strokes !== sent.strokes && !timer) flush();
        });
      writes.set(key, write);
    }

    function change(next: DrawingStroke[]) {
      if (!ready || remote) return;
      strokes = next;
      draft = { version, strokes };
      stored = persist(key, draft);
      show("saving");
      window.clearTimeout(timer);
      timer = window.setTimeout(flush, 450);
    }

    actions.current = {
      change,
      retry: () => {
        if (ready) flush();
        else void load();
      },
      resolve: (useLocal) => {
        if (!remote || !draft) return;
        const server = remote;
        remote = undefined;
        if (useLocal) {
          change(draft.strokes);
          flush();
        } else {
          discard(key, draft);
          draft = undefined;
          strokes = server.strokes;
          stored = true;
          show("saved");
        }
      },
    };
    if (token) void load();
    else show("failed");
    window.addEventListener("pagehide", flush);
    return () => {
      active = false;
      actions.current = null;
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [key, account, token, mapId, floorId]);

  const current = state?.key === key ? state : undefined;
  return {
    key,
    strokes: current?.strokes ?? empty,
    status: current?.status ?? "loading",
    remote: current?.remote,
    canEdit: current?.canEdit ?? false,
    stored: current?.stored ?? true,
    change: (strokes: DrawingStroke[]) => actions.current?.change(strokes),
    retry: () => actions.current?.retry(),
    resolve: (useLocal: boolean) => actions.current?.resolve(useLocal),
  };
}
