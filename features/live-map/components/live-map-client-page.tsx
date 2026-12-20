"use client";

import { ModalDialog } from "@/components/ui/modal-dialog";

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import type React from "react";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import type { LatLng } from "leaflet";
import {
  ChevronDown,
  ChevronsLeftRight,
  ChevronsRightLeft,
  CircleDot,
  Clock3,
  BusFront,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Hand,
  Leaf,
  Lock,
  LocateFixed,
  MapPinned,
  MonitorUp,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  RotateCcw,
  RotateCw,
  Search,
  Settings2,
  Trash2,
  Unlock,
  type LucideIcon,
} from "lucide-react";

import { useAppStore } from "@/components/providers/app-store-provider";
import {
  getLiveMapEventDetail,
  getLiveMapQuestDetail,
  getLiveMapStoryDetail,
} from "@/features/live-map/api";
import { getUserRoadmap, saveRoadmap } from "@/features/roadmap/api";
import {
  createQuestCompletionMap,
  toggleQuestCompletion,
} from "@/lib/quest/quest-completion";
import { cn } from "@/lib/utils/class-name";
import { LocationConnectionNotice } from "./location-connection-notice";
import { formatRaidRemaining, getAutomaticRaidTimer } from "@/lib/websocket/raid-state";
import { useWsStore } from "@/store/ws-store";
import type {
  EventObjective,
  EventInfo,
  LiveMapObjectivePoint,
  LiveMapPageData,
  LiveMapQuestInfo,
  LiveMapStoryPoint,
  StoryInfo,
  StoryObjective,
  StoryRequirement,
} from "@/types/api/live-map";
import type { QuestCompletionGraphNode } from "@/types/api/quest";
import type {
  LiveMapCanvasMarker,
  LiveMapDrawingMode,
  LiveMapPopupImage,
} from "./live-map-canvas";
import { useLiveMapPanel } from "./live-map-panel-state";
import { useScreenWakeLock } from "./use-screen-wake-lock";
import { useLiveMapParty } from "../party/use-live-map-party";
import { LiveMapPartyPanel } from "../party/live-map-party-panel";
import { LiveMapChatPanel } from "../chat/live-map-chat-panel";
import { partyText } from "../party/copy";
import { copyByLocale } from "./live-map-copy";
import {
  getDefaultFloor,
  getEventId,
  getEventMarkerSearchText,
  getEventPointLabel,
  findNestedObjectiveByPoint,
  getFloorLabel,
  getNestedObjectiveText,
  getQuestId,
  getQuestMarkerSearchText,
  getQuestObjectivePoint,
  getQuestPointLabel,
  getStaticMarkerSearchText,
  getStaticFaction,
  getStoryId,
  getStoryMarkerSearchText,
  getStoryPointLabel,
  groupStaticEntries,
  localizedName,
  localizedTitle,
  matchesFilterText,
  parseCanvasMarkerId,
  uniqueById,
  type PanelState,
  type StaticEntry,
} from "./live-map-data-utils";
import { getDocumentSpawnItemId } from "./live-map-document-spawns";
import {
  getDisabledIds,
  getEnabledIdsFromDisabled,
  readLiveMapFilterStorage,
  writeLiveMapFilterStorage,
} from "./live-map-filter-storage";
import {
  getEventDetailPointPopupHtml,
  getEventPointPopupHtml,
  getQuestDetailPointPopupHtml,
  getQuestPointPopupHtml,
  getStaticPointPopupHtml,
  getStoryDetailPointPopupHtml,
  getStoryPointPopupHtml,
} from "./live-map-marker-popup";
import { LiveMapLocationGuide } from "./live-map-location-guide";
import {
  readLiveMapMarkerDetailsPreference,
  readLiveMapPreferences,
  writeLiveMapMarkerDetailsPreference,
  writeLiveMapPreferences,
} from "./live-map-preferences-storage";
import {
  PanelBlock,
  RightSection,
  StaticPointSection,
} from "./live-map-sections";
import {
  findFloorForLocation,
  parseWhereText,
  type LiveMapLocation,
} from "./live-map-utils";
import {
  BTR_ROUTE_COLORS,
  formatBtrTime,
  getBtrRouteStatus,
} from "./live-map-btr";
import type {
  LiveMapBtrPrediction,
  LiveMapBtrRouteLayer,
} from "./live-map-canvas";

const LiveMapCanvas = dynamic(
  () => import("./live-map-canvas").then((mod) => mod.LiveMapCanvas),
  { ssr: false },
);
const DetailPanel = dynamic(
  () => import("./live-map-detail-panel").then((mod) => mod.DetailPanel),
  { ssr: false },
);
const LiveMapImagePopup = dynamic(
  () => import("./live-map-image-popup").then((mod) => mod.LiveMapImagePopup),
  { ssr: false },
);

const RIGHT_SECTION_IDS = ["quest", "story", "event"] as const;

function addPointMapNames(
  names: Set<string>,
  points:
    | Array<{ map?: { normalized_name?: string | null } | null }>
    | null
    | undefined,
) {
  (points ?? []).forEach((point) => {
    if (point.map?.normalized_name) {
      names.add(point.map.normalized_name);
    }
  });
}

function addMapListNames(
  names: Set<string>,
  maps: Array<{ normalized_name?: string | null }> | null | undefined,
) {
  (maps ?? []).forEach((map) => {
    if (map.normalized_name) {
      names.add(map.normalized_name);
    }
  });
}

function addStoryObjectiveMapNames(
  names: Set<string>,
  objectives: StoryObjective[],
) {
  (objectives ?? []).forEach((objective) => {
    addMapListNames(names, objective.maps);
    addPointMapNames(names, objective.live_map_points);
    addStoryObjectiveMapNames(names, objective.children ?? []);
  });
}

function addStoryRequirementMapNames(
  names: Set<string>,
  requirements: StoryRequirement[],
) {
  requirements.forEach((requirement) => {
    addMapListNames(names, requirement.maps ?? []);
    addPointMapNames(names, requirement.live_map_points ?? []);
  });
}

function addEventObjectiveMapNames(
  names: Set<string>,
  objectives: EventObjective[],
) {
  (objectives ?? []).forEach((objective) => {
    addPointMapNames(names, objective.live_map_points);
    addEventObjectiveMapNames(names, objective.children ?? []);
  });
}

function getPanelObjectiveMapNames(panel: PanelState | null) {
  const names = new Set<string>();

  if (!panel) {
    return names;
  }

  if (panel.type === "quest") {
    panel.info.objectives.forEach((objective) => {
      addMapListNames(names, objective.maps);
      addPointMapNames(names, objective.live_map_points ?? []);

      if (objective.live_map_point) {
        addPointMapNames(names, [objective.live_map_point]);
      }
    });
  }

  if (panel.type === "story") {
    addStoryObjectiveMapNames(names, panel.info.objectives);
    addStoryRequirementMapNames(names, panel.info.requirements);
  }

  if (panel.type === "event") {
    addEventObjectiveMapNames(names, panel.info.objectives);
  }

  return names;
}

function getStoryPointMapName(
  point: LiveMapObjectivePoint,
  maps: Array<{ id: string; normalized_name: string }>,
) {
  return (
    point.map?.normalized_name ??
    maps.find((map) => map.id === point.map_id)?.normalized_name ??
    null
  );
}

function isStoryRequirementPointOnMap(
  requirement: StoryRequirement,
  point: LiveMapObjectivePoint,
  normalizedName: string,
) {
  const pointMapName = getStoryPointMapName(point, requirement.maps ?? []);

  return !pointMapName || pointMapName === normalizedName;
}

function makeStoryPointFromRequirement(
  story: StoryInfo["story"],
  requirement: StoryRequirement,
  point: LiveMapObjectivePoint,
): LiveMapStoryPoint {
  return {
    floor_id: point.floor_id,
    id: point.id,
    map_id: point.map_id,
    objective_id: null,
    requirement_id: requirement.id,
    story_id: story.id,
    story_info: {
      objective: null,
      requirement: {
        description_en: requirement.description_en,
        description_ja: requirement.description_ja,
        description_ko: requirement.description_ko,
        id: requirement.id,
        requirement_type: requirement.requirement_type,
      },
      story,
    },
    x: point.x,
    z: point.z,
  };
}

function makeStoryListPoint(storyDetail: StoryInfo): LiveMapStoryPoint {
  const requirementWithPoint = storyDetail.requirements.find(
    (requirement) => (requirement.live_map_points ?? []).length > 0,
  );
  const firstPoint = requirementWithPoint?.live_map_points?.[0];

  if (requirementWithPoint && firstPoint) {
    return makeStoryPointFromRequirement(
      storyDetail.story,
      requirementWithPoint,
      firstPoint,
    );
  }

  return {
    floor_id: null,
    id: `${storyDetail.story.id}:summary`,
    map_id: "",
    objective_id: null,
    requirement_id: null,
    story_id: storyDetail.story.id,
    story_info: {
      objective: null,
      requirement: null,
      story: storyDetail.story,
    },
    x: 0,
    z: 0,
  };
}

function getLoadedStoryDetails(
  panel: PanelState | null,
  cache: Map<string, StoryInfo>,
) {
  const details = new Map<string, StoryInfo>();

  cache.forEach((detail) => {
    details.set(detail.story.id, detail);
  });

  if (panel?.type === "story") {
    details.set(panel.info.story.id, panel.info);
  }

  return Array.from(details.values());
}

function findStoryRequirementByPointId(info: StoryInfo, pointId: string) {
  for (const requirement of info.requirements) {
    const point = (requirement.live_map_points ?? []).find(
      (entry) => entry.id === pointId,
    );

    if (point) {
      return { point, requirement };
    }
  }

  return null;
}

function getStoryMarkerId(storyId: string, pointId: string) {
  return `story:${storyId}:${pointId}`;
}

function parseStoryMarkerPayload(value: string) {
  const separatorIndex = value.indexOf(":");

  if (separatorIndex === -1) {
    return {
      pointId: value,
      storyId: null,
    };
  }

  return {
    pointId: value.slice(separatorIndex + 1),
    storyId: value.slice(0, separatorIndex),
  };
}

function getCachedPopupHtml(
  cache: Map<string, string | undefined>,
  key: string,
  create: () => string | undefined,
) {
  if (cache.has(key)) {
    return cache.get(key);
  }

  const html = create();
  cache.set(key, html);
  return html;
}

function ViewSettingButton({
  checked,
  icon: Icon,
  label,
  onClick,
}: {
  checked: boolean;
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={checked}
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm font-bold text-gray-700 transition hover:bg-gray-100 hover:text-orange-500 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-orange-400 dark:text-gray-200 dark:hover:bg-[#2a2d31] dark:hover:text-orange-400"
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span
        aria-hidden="true"
        className={cn(
          "relative h-5 w-9 shrink-0 rounded-full transition-colors",
          checked ? "bg-orange-500" : "bg-gray-300 dark:bg-gray-600",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform",
            checked ? "translate-x-[18px]" : "translate-x-0.5",
          )}
        />
      </span>
    </button>
  );
}

export function LiveMapClientPage({
  data,
  initialCompletionGraph,
  normalizedName,
}: {
  data: LiveMapPageData;
  initialCompletionGraph: QuestCompletionGraphNode[];
  normalizedName: string;
}) {
  const party = useLiveMapParty(normalizedName);
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlFocusedMarkerId = searchParams.get("focus");
  const [localFocusedMarkerId, setLocalFocusedMarkerId] = useState<
    string | null | undefined
  >(undefined);
  const [focusRequestKey, setFocusRequestKey] = useState(0);
  const [closeMarkerPopupRequest, setCloseMarkerPopupRequest] = useState(0);
  const [focusTarget, setFocusTarget] = useState<{
    id: string;
    key: number;
    moveView: boolean;
    x: number;
    y: number;
  } | null>(null);
  const [, startFocusRouteTransition] = useTransition();
  const focusedMarkerId =
    localFocusedMarkerId === undefined
      ? urlFocusedMarkerId
      : localFocusedMarkerId;
  const locale = useAppStore((state) => state.uiLocale);
  const copy = copyByLocale[locale];
  const { data: session } = useSession();
  const accessToken = session?.accessToken;
  const latestWebsocketLocation = useWsStore((state) => state.latestLocation);
  const latestRaidState = useWsStore((state) => state.latestRaidState);
  const latestLogLocation = useWsStore((state) => state.latestLogLocation);
  const setLocationForMap = useWsStore((state) => state.setLocationForMap);
  const locationSession = useWsStore((state) => state.locationSession);
  const previousLocationEventRef = useRef<typeof latestWebsocketLocation>(null);
  const previousTransitCountRef = useRef<number | null>(null);
  const [raidClock, setRaidClock] = useState(() => Date.now());
  const [isBtrVisible, setIsBtrVisible] = useState(true);
  const [isBtrPanelCollapsed, setIsBtrPanelCollapsed] = useState(false);
  const [manualBtrMinutes, setManualBtrMinutes] = useState(() =>
    String(Math.floor((data.btr_routes?.[0]?.raid_duration_seconds ?? 0) / 60)),
  );
  const [manualBtrSeconds, setManualBtrSeconds] = useState("00");
  const [isBtrCorrectionOpen, setIsBtrCorrectionOpen] = useState(false);
  const [manualBtrTimer, setManualBtrTimer] = useState<{
    remainingSeconds: number;
    startedAt: number | null;
  } | null>(null);
  const [selectedBtrRouteId, setSelectedBtrRouteId] = useState<string | null>(
    null,
  );
  const [isTransitDetected, setIsTransitDetected] = useState(false);
  const eventDetailCacheRef = useRef<Map<string, EventInfo>>(new Map());
  const openPanelForMarkerIdRef = useRef<
    (markerId: string) => Promise<boolean>
  >(() => Promise.resolve(false));
  const popupHtmlCacheRef = useRef<Map<string, string | undefined>>(new Map());
  const prefetchedMapNamesRef = useRef<Set<string>>(new Set());
  const questDetailCacheRef = useRef<Map<string, LiveMapQuestInfo>>(new Map());
  const storyDetailCacheRef = useRef<Map<string, StoryInfo>>(new Map());
  const focusRequestKeyRef = useRef(0);
  const skipMarkerDetailAutoOpenRef = useRef<string | null>(null);
  const initializedFilterMapRef = useRef<string | null>(null);
  const [where, setWhere] = useState("");
  const [location, setLocation] = useState<LiveMapLocation | null>(null);
  const [mousePosition, setMousePosition] = useState<LatLng | null>(null);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isMapSelectorOpen, setIsMapSelectorOpen] = useState(false);
  const [isLeftPanelOpen, setIsLeftPanelOpen] = useState(true);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);
  const [mobileSidebar, setMobileSidebar] = useState<"left" | "right" | null>(
    null,
  );
  const [isAutoPanLocked, setIsAutoPanLocked] = useState(false);
  const [autoDetectMap, setAutoDetectMap] = useState(true);
  const autoMapNavigationEvent = useWsStore((state) => state.autoMapNavigationEvent);
  const autoMapNavigationTime = useWsStore((state) => state.autoMapNavigationTime);
  const setAutoMapNavigationEvent = useWsStore((state) => state.setAutoMapNavigationEvent);
  const [areStaticLabelsVisible, setAreStaticLabelsVisible] = useState(true);
  const [isEyeComfortMode, setIsEyeComfortMode] = useState(false);
  const [keepScreenAwake, setKeepScreenAwake] = useState(false);
  const screenWakeLockStatus = useScreenWakeLock(keepScreenAwake);
  const [isMarkerSimplified, setIsMarkerSimplified] = useState(false);
  const [floorSeparationIntensity, setFloorSeparationIntensity] = useState<
    "low" | "medium" | "high"
  >("medium");
  const [openMarkerDetailsOnMarkerClick, setOpenMarkerDetailsOnMarkerClick] =
    useState(true);
  const [mapRotation, setMapRotation] = useState<0 | 90 | 180 | 270>(0);
  const [mapRotations, setMapRotations] = useState<Record<string, number>>({});
  const [isMapRotating, setIsMapRotating] = useState(false);
  const rotationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [hasLoadedPreferences, setHasLoadedPreferences] = useState(false);
  const [isDrawingToolbarOpen, setIsDrawingToolbarOpen] = useState(false);
  const [isClearDrawingConfirmOpen, setIsClearDrawingConfirmOpen] =
    useState(false);
  const { open: isViewSettingsOpen, setOpen: setIsViewSettingsOpen } = useLiveMapPanel("view-settings");
  const mapToolbarRef = useRef<HTMLDivElement | null>(null);
  const [drawingMode, setDrawingMode] = useState<LiveMapDrawingMode>("hand");
  const [undoDrawingRequest, setUndoDrawingRequest] = useState(0);
  const [clearDrawingRequest, setClearDrawingRequest] = useState(0);
  const [panel, setPanel] = useState<PanelState | null>(null);
  const [questDetailCache, setQuestDetailCache] = useState(() => new Map<string, LiveMapQuestInfo>());
  const [imagePopup, setImagePopup] = useState<LiveMapPopupImage | null>(null);
  const [notice, setNotice] = useState("");
  const [loadingQuestNormalizedName, setLoadingQuestNormalizedName] = useState<
    string | null
  >(null);
  const [savingQuestId, setSavingQuestId] = useState<string | null>(null);
  const [completedQuestIds, setCompletedQuestIds] = useState<string[]>([]);
  const [selectedStaticId, setSelectedStaticId] = useState<string | null>(null);
  const questById = useMemo(
    () => createQuestCompletionMap(initialCompletionGraph),
    [initialCompletionGraph],
  );

  useEffect(() => {
    if (panel) {
      setMobileSidebar(null);
    }
  }, [panel]);
  const sortedFloors = useMemo(() => [...data.floors], [data.floors]);

  useEffect(() => {
    const preferences = readLiveMapPreferences();
    const markerDetailsPreference = readLiveMapMarkerDetailsPreference();

    if (preferences) {
      setAreStaticLabelsVisible(preferences.areStaticLabelsVisible);
      setIsAutoPanLocked(preferences.isAutoPanLocked);
      setAutoDetectMap(preferences.autoDetectMap);
      setIsEyeComfortMode(preferences.isEyeComfortMode);
      setKeepScreenAwake(preferences.keepScreenAwake);
      setIsMarkerSimplified(preferences.isMarkerSimplified);
      setFloorSeparationIntensity(preferences.floorSeparationIntensity);
      setIsRightPanelOpen(preferences.isRightPanelOpen);
      setIsBtrVisible(preferences.isBtrVisible);
      setMapRotations(preferences.mapRotations);

    }

    setOpenMarkerDetailsOnMarkerClick(
      markerDetailsPreference ??
        preferences?.openQuestDetailsOnMarkerClick ??
        true,
    );
    setHasLoadedPreferences(true);
  }, []);

  useEffect(() => {
    if (!hasLoadedPreferences) {
      return;
    }

    writeLiveMapPreferences({
      autoDetectMap,
      areStaticLabelsVisible,
      isAutoPanLocked,
      isEyeComfortMode,
      keepScreenAwake,
      isMarkerSimplified,
      openQuestDetailsOnMarkerClick: openMarkerDetailsOnMarkerClick,
      isRightPanelOpen,
      isBtrVisible,
      floorSeparationIntensity,
      mapRotations,
    });
    writeLiveMapMarkerDetailsPreference(openMarkerDetailsOnMarkerClick);
  }, [
    autoDetectMap,
    areStaticLabelsVisible,
    hasLoadedPreferences,
    isAutoPanLocked,
    isBtrVisible,
    isEyeComfortMode,
    keepScreenAwake,
    isMarkerSimplified,
    isRightPanelOpen,
    mapRotations,
    openMarkerDetailsOnMarkerClick,
    floorSeparationIntensity,
  ]);

  useEffect(() => {
    if (!hasLoadedPreferences) {
      return;
    }

    const savedRotation = mapRotations[normalizedName];
    setMapRotation(
      savedRotation === 90 || savedRotation === 180 || savedRotation === 270
        ? savedRotation
        : 0,
    );
  }, [hasLoadedPreferences, mapRotations, normalizedName]);

  const rotateMap = useCallback(() => {
    if (isMapRotating) {
      return;
    }

    setIsMapRotating(true);
    setMapRotation((current) => {
      const next = ((current + 90) % 360) as 0 | 90 | 180 | 270;
      setMapRotations((rotations) => ({
        ...rotations,
        [normalizedName]: next,
      }));
      return next;
    });
    rotationTimeoutRef.current = setTimeout(() => {
      setIsMapRotating(false);
      rotationTimeoutRef.current = null;
    }, 200);
  }, [isMapRotating, normalizedName]);

  useEffect(() => {
    return () => {
      if (rotationTimeoutRef.current) {
        clearTimeout(rotationTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => () => setIsViewSettingsOpen(false), [setIsViewSettingsOpen]);

  useEffect(() => {
    if (!isViewSettingsOpen) {
      return;
    }

    const closeSettings = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent && event.key === "Escape") {
        setIsViewSettingsOpen(false);
        return;
      }

      if (
        event instanceof MouseEvent &&
        mapToolbarRef.current &&
        !mapToolbarRef.current.contains(event.target as Node)
      ) {
        setIsViewSettingsOpen(false);
      }
    };

    window.addEventListener("mousedown", closeSettings);
    window.addEventListener("keydown", closeSettings);
    return () => {
      window.removeEventListener("mousedown", closeSettings);
      window.removeEventListener("keydown", closeSettings);
    };
  }, [isViewSettingsOpen, setIsViewSettingsOpen]);

  useEffect(() => {
    if (!isClearDrawingConfirmOpen) {
      return;
    }

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsClearDrawingConfirmOpen(false);
      }
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isClearDrawingConfirmOpen]);
  const defaultFloor = getDefaultFloor(sortedFloors);
  const defaultFloorId = defaultFloor?.id ?? "";
  const [selectedFloorId, setSelectedFloorId] = useState(() => defaultFloorId);
  const selectedMap =
    data.map_selector.find(
      (entry) => entry.normalized_name === normalizedName,
    ) ?? data.map_selector[0];
  const getPartyFloorLabel = useCallback(
    (floorId: string) => {
      const floor = sortedFloors.find((entry) => entry.id === floorId);
      if (!floor) return floorId;
      const floorName = localizedName(
        floor as unknown as Record<string, unknown>,
        locale,
      );
      const currentMapName = selectedMap
        ? localizedName(
            selectedMap as unknown as Record<string, unknown>,
            locale,
          )
        : "";
      if (currentMapName && floorName.startsWith(currentMapName)) {
        return floorName.slice(currentMapName.length).trim() || floorName;
      }
      return floorName;
    },
    [locale, selectedMap, sortedFloors],
  );
  const selectedFloor =
    sortedFloors.find((floor) => floor.id === selectedFloorId) ?? defaultFloor;
  const coordinateInfo = useMemo(() => {
    const bounds = selectedFloor?.map_bounds;
    if (!bounds) return data.coordinate_info;

    return {
      id: selectedFloor.map_id,
      image_bounds: bounds,
      map_bounds: bounds,
      default_zoom_level: selectedFloor.default_zoom_level ?? data.coordinate_info?.default_zoom_level ?? 0,
    };
  }, [data.coordinate_info, selectedFloor]);
  const currentMapId =
    selectedFloor?.map_id ??
    data.coordinate_info?.id ??
    data.floors[0]?.map_id ??
    null;
  const { mapId: partyMapId, setViewMap, setViewedMapName } = party;
  const viewedFloorId = selectedFloor?.id;
  useEffect(() => {
    setViewedMapName(normalizedName);
    return () => setViewedMapName(null);
  }, [normalizedName, setViewedMapName]);

  useEffect(() => {
    setViewMap(partyMapId && viewedFloorId
      ? { type: "view_map", map_id: partyMapId, floor_id: viewedFloorId }
      : undefined);
    return () => setViewMap(undefined);
  }, [partyMapId, viewedFloorId, setViewMap]);
  const partyMarkers = useMemo<LiveMapCanvasMarker[]>(
    () =>
      (party.snapshot?.markers ?? [])
        .filter(
          (marker) => marker.map_id === party.mapId,
        )
        .map((marker) => {
          const member = party.snapshot?.members.find(
            (entry) => entry.id === marker.created_by_member_id,
          );
          return {
            id: `party:${marker.id}`,
            kind: "party",
            floorId: marker.floor_id,
            x: marker.x,
            y: marker.z,
            partyColor: member?.color,
            partyFloorLabel: getPartyFloorLabel(marker.floor_id),
            partyType: marker.marker_type,
            label: `${marker.label || partyText(locale, "공유 마커", "Shared marker", "共有マーカー")} · ${member?.nickname ?? ""}`,
          };
        }),
    [party.snapshot, party.mapId, getPartyFloorLabel, locale],
  );
  const resolvePointFloorId = useCallback(
    (point: { floor_id?: string | null }) => point.floor_id ?? null,
    [],
  );
  const selectPointFloor = useCallback(
    (point: { floor_id?: string | null }) => {
      const floorId = resolvePointFloorId(point);

      if (floorId) {
        setSelectedFloorId(floorId);
      }
    },
    [resolvePointFloorId],
  );

  const questEntries = useMemo(
    () =>
      uniqueById(
        data.quest_points
          .filter((point) => point.quest_info)
          .map((point) => ({
            id: getQuestId(point),
            point,
          })),
      ),
    [data.quest_points],
  );
  const storyEntries = useMemo(
    () =>
      uniqueById([
        ...data.story_points
          .filter((point) => point.story_info)
          .map((point) => ({
            id: getStoryId(point),
            point,
          })),
        ...getLoadedStoryDetails(panel, storyDetailCacheRef.current).map(
          (storyDetail) => ({
            id: storyDetail.story.id,
            point: makeStoryListPoint(storyDetail),
          }),
        ),
      ]),
    [data.story_points, panel],
  );
  const eventEntries = useMemo(
    () =>
      uniqueById(
        data.event_points
          .filter((point) => point.event_info)
          .map((point) => ({
            id: getEventId(point),
            point,
          })),
      ),
    [data.event_points],
  );
  const activeStaticPoints = useMemo(() => {
    const hasUsageFlags = data.static_points.some(
      (point) => typeof point.is_use === "boolean",
    );

    return hasUsageFlags
      ? data.static_points.filter((point) => point.is_use === true)
      : data.static_points;
  }, [data.static_points]);
  const staticEntries = useMemo<StaticEntry[]>(
    () =>
      uniqueById(activeStaticPoints.map((point) => ({ id: point.id, point }))),
    [activeStaticPoints],
  );
  const staticGroups = useMemo(
    () => groupStaticEntries(staticEntries),
    [staticEntries],
  );
  const [enabledQuestIds, setEnabledQuestIds] = useState<Set<string>>(
    new Set(),
  );
  const [enabledStoryIds, setEnabledStoryIds] = useState<Set<string>>(
    new Set(),
  );
  const [enabledEventIds, setEnabledEventIds] = useState<Set<string>>(
    new Set(),
  );
  const [enabledStaticIds, setEnabledStaticIds] = useState<Set<string>>(
    new Set(),
  );
  const [questFilterQuery, setQuestFilterQuery] = useState("");
  const [storyFilterQuery, setStoryFilterQuery] = useState("");
  const [eventFilterQuery, setEventFilterQuery] = useState("");
  const [staticFilterQuery, setStaticFilterQuery] = useState("");
  const [expandedRightSections, setExpandedRightSections] = useState<
    Set<string>
  >(() => new Set(["quest", "story", "event"]));
  const areAllRightSectionsOpen = RIGHT_SECTION_IDS.every((section) =>
    expandedRightSections.has(section),
  );
  const [hydratedFilterMap, setHydratedFilterMap] = useState<string | null>(
    null,
  );
  const [expandedStaticCategories, setExpandedStaticCategories] = useState<
    Set<string>
  >(new Set());
  const requestMarkerFocus = useCallback(
    (
      markerId: string | null,
      position?: { x: number; y: number },
      { moveView = true }: { moveView?: boolean } = {},
    ) => {
      setLocalFocusedMarkerId(markerId);

      if (markerId) {
        const nextKey = focusRequestKeyRef.current + 1;
        focusRequestKeyRef.current = nextKey;

        setFocusRequestKey(nextKey);
        setFocusTarget(
          position
            ? {
                id: markerId,
                key: nextKey,
                moveView,
                x: position.x,
                y: position.y,
              }
            : null,
        );
      } else {
        setFocusTarget(null);
      }
    },
    [],
  );

  useEffect(() => {
    popupHtmlCacheRef.current.clear();
  }, [data, locale]);

  useEffect(() => {
    if (initializedFilterMapRef.current === normalizedName) {
      return;
    }

    initializedFilterMapRef.current = normalizedName;
    setHydratedFilterMap(null);

    const savedFilters = readLiveMapFilterStorage(normalizedName);
    const questIds = questEntries.map((entry) => entry.id);
    const storyIds = storyEntries.map((entry) => entry.id);
    const eventIds = eventEntries.map((entry) => entry.id);
    const staticIds = staticEntries.map((entry) => entry.id);

    setEnabledQuestIds(
      getEnabledIdsFromDisabled(questIds, savedFilters?.disabledQuestIds),
    );
    setEnabledStoryIds(
      getEnabledIdsFromDisabled(storyIds, savedFilters?.disabledStoryIds),
    );
    setEnabledEventIds(
      getEnabledIdsFromDisabled(eventIds, savedFilters?.disabledEventIds),
    );
    setEnabledStaticIds(
      getEnabledIdsFromDisabled(staticIds, savedFilters?.disabledStaticIds),
    );
    setExpandedStaticCategories(new Set());
    setHydratedFilterMap(normalizedName);
  }, [eventEntries, normalizedName, questEntries, staticEntries, storyEntries]);

  useEffect(() => {
    if (hydratedFilterMap !== normalizedName) {
      return;
    }

    const questIds = questEntries.map((entry) => entry.id);
    const storyIds = storyEntries.map((entry) => entry.id);
    const eventIds = eventEntries.map((entry) => entry.id);
    const staticIds = staticEntries.map((entry) => entry.id);

    writeLiveMapFilterStorage(normalizedName, {
      disabledEventIds: getDisabledIds(eventIds, enabledEventIds),
      disabledQuestIds: getDisabledIds(questIds, enabledQuestIds),
      disabledStaticIds: getDisabledIds(staticIds, enabledStaticIds),
      disabledStoryIds: getDisabledIds(storyIds, enabledStoryIds),
    });
  }, [
    enabledEventIds,
    enabledQuestIds,
    enabledStaticIds,
    enabledStoryIds,
    eventEntries,
    hydratedFilterMap,
    normalizedName,
    questEntries,
    staticEntries,
    storyEntries,
  ]);

  useEffect(() => {
    if (
      localFocusedMarkerId !== undefined &&
      urlFocusedMarkerId === localFocusedMarkerId
    ) {
      setLocalFocusedMarkerId(undefined);
    }
  }, [localFocusedMarkerId, urlFocusedMarkerId]);

  useEffect(() => {
    setLocalFocusedMarkerId(undefined);
  }, [normalizedName]);

  useEffect(() => {
    getPanelObjectiveMapNames(panel).forEach((mapName) => {
      if (
        mapName === normalizedName ||
        prefetchedMapNamesRef.current.has(mapName)
      ) {
        return;
      }

      prefetchedMapNamesRef.current.add(mapName);
      router.prefetch(`/live-map/${mapName}`);
    });
  }, [normalizedName, panel, router]);

  useEffect(() => {
    setEnabledQuestIds((current) => {
      const next = new Set(current);

      completedQuestIds.forEach((questId) => next.delete(questId));

      return next;
    });
  }, [completedQuestIds]);

  useEffect(() => {
    let cancelled = false;

    if (!accessToken) {
      setCompletedQuestIds([]);
      return;
    }

    getUserRoadmap(accessToken)
      .then((questList) => {
        if (!cancelled) {
          setCompletedQuestIds(
            questList.filter(
              (value): value is string => typeof value === "string",
            ),
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          showNotice(copy.loginRequired);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, copy.loginRequired]);

  const visibleMarkers = useMemo<LiveMapCanvasMarker[]>(() => {
    const popupHtmlCache = popupHtmlCacheRef.current;
    const questMarkers = data.quest_points
      .filter((point) => {
        const questId = getQuestId(point);
        const isFocused = focusedMarkerId === `quest:${point.id}`;
        const matchesQuery = matchesFilterText(
          getQuestMarkerSearchText(point, locale),
          questFilterQuery,
        );

        return (
          point.quest_info &&
          matchesQuery &&
          (isFocused ||
            (enabledQuestIds.has(questId) &&
              !completedQuestIds.includes(questId)))
        );
      })
      .map<LiveMapCanvasMarker>((point) => {
        const questId = getQuestId(point);
        const questDetail =
          panel?.type === "quest" && panel.id === questId
            ? panel.info
            : (questDetailCache.get(questId) ??
              (point.quest_info?.quest?.normalized_name
                ? questDetailCache.get(
                    point.quest_info.quest.normalized_name,
                  )
                : undefined));

        return {
          floorId: resolvePointFloorId(point),
          groupId: questId,
          id: `quest:${point.id}`,
          kind: "quest",
          label: getQuestPointLabel(point, locale),
          popupHtml: getCachedPopupHtml(
            popupHtmlCache,
            `${locale}:quest:${point.id}:${questDetail ? `detail:${questDetail.quest.id}` : "summary"}`,
            () =>
              questDetail
                ? getQuestDetailPointPopupHtml(point, questDetail, locale)
                : getQuestPointPopupHtml(point, locale),
          ),
          x: point.x,
          y: point.z,
        };
      });
    const storyMarkers = data.story_points
      .filter((point) => {
        const storyId = getStoryId(point);
        const markerId = getStoryMarkerId(storyId, point.id);

        return (
          point.story_info &&
          matchesFilterText(
            getStoryMarkerSearchText(point, locale),
            storyFilterQuery,
          ) &&
          (focusedMarkerId === markerId ||
            focusedMarkerId === `story:${point.id}` ||
            enabledStoryIds.has(storyId))
        );
      })
      .map<LiveMapCanvasMarker>((point) => {
        const storyId = getStoryId(point);
        const storyDetail =
          panel?.type === "story" && panel.id === storyId
            ? panel.info
            : storyDetailCacheRef.current.get(storyId);
        const storyObjective = storyDetail
          ? findNestedObjectiveByPoint(
              storyDetail.objectives,
              point.id,
              point.objective_id,
            )
          : null;
        const storyLabel =
          getNestedObjectiveText(storyObjective, point.id, locale) ||
          getStoryPointLabel(point, locale);

        return {
          floorId: resolvePointFloorId(point),
          groupId: storyId,
          id: getStoryMarkerId(storyId, point.id),
          kind: "story",
          label: storyLabel,
          popupHtml: getCachedPopupHtml(
            popupHtmlCache,
            `${locale}:story:${storyId}:${point.id}:${storyDetail ? `detail:${storyDetail.story.id}` : "summary"}`,
            () =>
              storyDetail
                ? getStoryDetailPointPopupHtml(point, storyDetail, locale)
                : getStoryPointPopupHtml(point, locale),
          ),
          x: point.x,
          y: point.z,
        };
      });
    const existingStoryMarkerIds = new Set(
      storyMarkers.map((marker) => marker.id),
    );
    const storyRequirementMarkers = getLoadedStoryDetails(
      panel,
      storyDetailCacheRef.current,
    )
      .flatMap((storyDetail) =>
        storyDetail.requirements.flatMap((requirement) =>
          (requirement.live_map_points ?? [])
            .filter((point) =>
              isStoryRequirementPointOnMap(requirement, point, normalizedName),
            )
            .map((point) => ({
              point: makeStoryPointFromRequirement(
                storyDetail.story,
                requirement,
                point,
              ),
              requirement,
              storyDetail,
            })),
        ),
      )
      .filter(
        ({ point, requirement, storyDetail }) =>
          !existingStoryMarkerIds.has(
            getStoryMarkerId(storyDetail.story.id, point.id),
          ) &&
          matchesFilterText(
            [
              localizedTitle(
                storyDetail.story as unknown as Record<string, unknown>,
                locale,
              ),
              getStoryPointLabel(point, locale),
            ].join(" "),
            storyFilterQuery,
          ) &&
          (focusedMarkerId ===
            getStoryMarkerId(storyDetail.story.id, point.id) ||
            focusedMarkerId === `story:${point.id}` ||
            enabledStoryIds.has(storyDetail.story.id)) &&
          (requirement.live_map_points ?? []).some(
            (entry) => entry.id === point.id,
          ),
      )
      .map<LiveMapCanvasMarker>(({ point, storyDetail }) => ({
        floorId: resolvePointFloorId(point),
        groupId: storyDetail.story.id,
        id: getStoryMarkerId(storyDetail.story.id, point.id),
        kind: "story",
        label: getStoryPointLabel(point, locale),
        popupHtml: getCachedPopupHtml(
          popupHtmlCache,
          `${locale}:story:${storyDetail.story.id}:${point.id}:detail:${storyDetail.story.id}:requirement`,
          () => getStoryDetailPointPopupHtml(point, storyDetail, locale),
        ),
        x: point.x,
        y: point.z,
      }));
    const eventMarkers = data.event_points
      .filter(
        (point) =>
          point.event_info &&
          point.map_id === currentMapId &&
          matchesFilterText(
            getEventMarkerSearchText(point, locale),
            eventFilterQuery,
          ) &&
          (focusedMarkerId === `event:${point.id}` ||
            enabledEventIds.has(getEventId(point))),
      )
      .map<LiveMapCanvasMarker>((point) => {
        const eventId = getEventId(point);
        const eventDetail =
          panel?.type === "event" && panel.id === eventId
            ? panel.info
            : eventDetailCacheRef.current.get(eventId);
        const eventObjective = eventDetail
          ? findNestedObjectiveByPoint(
              eventDetail.objectives,
              point.id,
              point.objective_id,
            )
          : null;
        const eventLabel =
          getNestedObjectiveText(eventObjective, point.id, locale) ||
          getEventPointLabel(point, locale);

        return {
          floorId: resolvePointFloorId(point),
          groupId: eventId,
          id: `event:${point.id}`,
          kind: "event",
          label: eventLabel,
          popupHtml: getCachedPopupHtml(
            popupHtmlCache,
            `${locale}:event:${point.id}:${eventDetail ? `detail:${eventDetail.event.id}` : "summary"}`,
            () =>
              eventDetail
                ? getEventDetailPointPopupHtml(point, eventDetail, locale)
                : getEventPointPopupHtml(point, locale),
          ),
          x: point.x,
          y: point.z,
        };
      });
    const staticMarkers = activeStaticPoints
      .filter(
        (point) =>
          matchesFilterText(
            getStaticMarkerSearchText(point, locale, copy),
            staticFilterQuery,
          ) &&
          (focusedMarkerId === `static:${point.id}` ||
            enabledStaticIds.has(point.id)),
      )
      .map<LiveMapCanvasMarker>((point) => ({
        floorId: resolvePointFloorId(point),
        id: `static:${point.id}`,
        kind: "static",
        label: localizedName(
          point as unknown as Record<string, unknown>,
          locale,
        ),
        popupHtml:
          point.category === "landmark"
            ? undefined
            : getCachedPopupHtml(
                popupHtmlCache,
                `${locale}:static:${point.id}`,
                () => getStaticPointPopupHtml(point, locale, copy),
              ),
        staticCategory: point.category,
        staticFaction: getStaticFaction(point),
        staticItemId: getDocumentSpawnItemId(point) ?? undefined,
        x: point.x,
        y: point.z,
      }));

    return [
      ...questMarkers,
      ...storyMarkers,
      ...storyRequirementMarkers,
      ...eventMarkers,
      ...staticMarkers,
    ];
  }, [
    data.event_points,
    data.quest_points,
    activeStaticPoints,
    data.story_points,
    completedQuestIds,
    currentMapId,
    enabledEventIds,
    enabledQuestIds,
    enabledStaticIds,
    enabledStoryIds,
    eventFilterQuery,
    focusedMarkerId,
    panel,
    questDetailCache,
    questFilterQuery,
    staticFilterQuery,
    storyFilterQuery,
    copy,
    locale,
    normalizedName,
    resolvePointFloorId,
  ]);

  const temporaryPartyMarkers = useMemo<LiveMapCanvasMarker[]>(
    () =>
      party.positions
        .filter(
          (event) =>
            (event.data.map_id ?? party.snapshot?.room.map_id) ===
            party.mapId,
        )
        .map((event) => ({
          id: `party-${event.type}:${event.data.member_id}`,
          kind: "party",
          floorId: event.data.floor_id,
          x: event.data.x,
          y: event.data.z,
          partyColor: event.data.color,
          partyFloorLabel: getPartyFloorLabel(event.data.floor_id),
          partyTemporary: event.type,
          partyYaw: event.data.yaw,
          partyType: "normal",
          label: `${event.data.nickname} · ${partyText(locale, "위치", "Position", "位置")}`,
        })),
    [
      party.positions,
      party.mapId,
      party.snapshot?.room.map_id,
      getPartyFloorLabel,
      locale,
    ],
  );
  const allVisibleMarkers = useMemo(
    () => [...visibleMarkers, ...partyMarkers, ...temporaryPartyMarkers],
    [visibleMarkers, partyMarkers, temporaryPartyMarkers],
  );
  const canvasMarkers = useMemo(() => {
    const opacitySteps = {
      low: [0.8, 0.6, 0.4],
      medium: [0.7, 0.4, 0.2],
      high: [0.5, 0.25, 0.1],
    }[floorSeparationIntensity];
    const activeFloorNo = selectedFloor?.floor_no;
    const floorNumbers = new Map(
      sortedFloors.map((floor) => [floor.id, floor.floor_no]),
    );

    return allVisibleMarkers.map((marker) => {
      if (
        marker.kind === "party" ||
        marker.floorId === null ||
        marker.floorId === selectedFloor?.id ||
        activeFloorNo === undefined
      ) {
        return marker;
      }
      const markerFloorNo = floorNumbers.get(marker.floorId);
      if (markerFloorNo === undefined) return marker;
      const distance = Math.abs(markerFloorNo - activeFloorNo);
      return {
        ...marker,
        otherFloorOpacity: opacitySteps[Math.min(Math.max(distance, 1), 3) - 1],
      };
    });
  }, [
    allVisibleMarkers,
    floorSeparationIntensity,
    selectedFloor?.floor_no,
    selectedFloor?.id,
    sortedFloors,
  ]);

  const highlightedMarkerGroup = useMemo(() => {
    if (
      panel?.type === "quest" ||
      panel?.type === "story" ||
      panel?.type === "event"
    ) {
      return { id: panel.id, kind: panel.type };
    }

    const focusedMarker = visibleMarkers.find(
      (marker) => marker.id === focusedMarkerId,
    );

    if (
      focusedMarker?.groupId &&
      (focusedMarker.kind === "quest" ||
        focusedMarker.kind === "story" ||
        focusedMarker.kind === "event")
    ) {
      return {
        id: focusedMarker.groupId,
        kind: focusedMarker.kind,
      };
    }

    return null;
  }, [focusedMarkerId, panel, visibleMarkers]);

  function showNotice(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2200);
  }

  function applyWhereText(
    text: string,
    { save = true }: { save?: boolean } = {},
  ) {
    const parsed = parseWhereText(text);
    if (party.roomId && parsed) {
      party.shareLocation(text);
      if (party.actualMapName !== normalizedName) {
        setLocation(null);
        return;
      }
    }
    setLocation(parsed);

    if (!parsed) {
      return;
    }

    if (save) {
      setLocationForMap(normalizedName, text);
    }

    const matchedFloor = findFloorForLocation(sortedFloors, parsed);

    if (matchedFloor) {
      setSelectedFloorId(matchedFloor.id);
    }
  }

  function handlePaste(event: React.ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const pastedText = event.clipboardData.getData("text");
    setWhere(pastedText);
    window.setTimeout(() => applyWhereText(pastedText), 0);
  }

  const replaceFocusParam = useCallback(
    (markerId: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("focus", markerId);
      const queryString = params.toString();

      startFocusRouteTransition(() => {
        router.replace(`/live-map/${normalizedName}?${queryString}`, {
          scroll: false,
        });
      });
    },
    [normalizedName, router, searchParams, startFocusRouteTransition],
  );

  const openImagePopup = useCallback((image: LiveMapPopupImage) => {
    setImagePopup(image);
  }, []);

  const navigateImagePopup = useCallback((index: number) => {
    setImagePopup((current) => {
      const nextImage = current?.images?.[index];

      if (!current || !nextImage) {
        return current;
      }

      return {
        ...nextImage,
        images: current.images,
        index,
      };
    });
  }, []);

  const loadQuestDetail = useCallback(
    async (questIdOrNormalizedName: string) => {
      const cached = questDetailCacheRef.current.get(questIdOrNormalizedName);

      if (cached) {
        return cached;
      }

      const detail = await getLiveMapQuestDetail(questIdOrNormalizedName);
      questDetailCacheRef.current.set(detail.quest.id, detail);
      questDetailCacheRef.current.set(detail.quest.normalized_name, detail);
      questDetailCacheRef.current.set(questIdOrNormalizedName, detail);
      setQuestDetailCache(new Map(questDetailCacheRef.current));
      return detail;
    },
    [],
  );

  const loadStoryDetail = useCallback(async (storyId: string) => {
    const cached = storyDetailCacheRef.current.get(storyId);

    if (cached) {
      return cached;
    }

    const detail = await getLiveMapStoryDetail(storyId);
    storyDetailCacheRef.current.set(detail.story.id, detail);
    storyDetailCacheRef.current.set(storyId, detail);
    setEnabledStoryIds((current) => new Set([...current, detail.story.id]));
    return detail;
  }, []);

  const loadEventDetail = useCallback(async (eventId: string) => {
    const cached = eventDetailCacheRef.current.get(eventId);

    if (cached) {
      return cached;
    }

    const detail = await getLiveMapEventDetail(eventId);
    eventDetailCacheRef.current.set(detail.event.id, detail);
    eventDetailCacheRef.current.set(eventId, detail);
    return detail;
  }, []);

  const focusQuestObjective = useCallback(
    (
      objective: LiveMapQuestInfo["objectives"][number],
      questId: string,
      pointId?: string,
    ) => {
      const point = getQuestObjectivePoint(objective, pointId);

      if (!point) {
        return;
      }

      const targetMap =
        point.map?.normalized_name ??
        objective.maps?.find((map) => map.id === point.map_id)
          ?.normalized_name ??
        objective.maps?.[0]?.normalized_name ??
        normalizedName;
      const focus = `quest:${point.id}`;
      requestMarkerFocus(focus, { x: point.x, y: point.z });

      selectPointFloor(point);

      if (targetMap === normalizedName) {
        setPanel((current) =>
          current?.type === "quest" && current.id === questId
            ? {
                ...current,
                pointId: point.id,
              }
            : current,
        );

        if (focusedMarkerId !== focus) {
          replaceFocusParam(focus);
        }
        return;
      }

      setLocalFocusedMarkerId(null);
      setFocusTarget(null);
      setPanel(null);
      setSelectedStaticId(null);
      router.push(`/live-map/${targetMap}?focus=${encodeURIComponent(focus)}`, {
        scroll: false,
      });
    },
    [
      focusedMarkerId,
      normalizedName,
      replaceFocusParam,
      requestMarkerFocus,
      router,
      selectPointFloor,
    ],
  );

  const focusStoryObjective = useCallback(
    (objective: StoryObjective, storyId: string, pointId?: string) => {
      const point = pointId
        ? objective.live_map_points.find((entry) => entry.id === pointId)
        : objective.live_map_points[0];

      if (!point) {
        return;
      }

      const targetMap =
        point.map?.normalized_name ??
        objective.maps?.find((map) => map.id === point.map_id)
          ?.normalized_name ??
        objective.maps?.[0]?.normalized_name ??
        normalizedName;
      const focus = getStoryMarkerId(storyId, point.id);
      requestMarkerFocus(focus, { x: point.x, y: point.z });

      selectPointFloor(point);

      if (targetMap === normalizedName) {
        setPanel((current) =>
          current?.type === "story" && current.id === storyId
            ? {
                ...current,
                objectiveId: objective.objective_id,
                pointId: point.id,
              }
            : current,
        );

        if (focusedMarkerId !== focus) {
          replaceFocusParam(focus);
        }
        return;
      }

      setLocalFocusedMarkerId(null);
      setFocusTarget(null);
      setPanel(null);
      setSelectedStaticId(null);
      router.push(`/live-map/${targetMap}?focus=${encodeURIComponent(focus)}`, {
        scroll: false,
      });
    },
    [
      focusedMarkerId,
      normalizedName,
      replaceFocusParam,
      requestMarkerFocus,
      router,
      selectPointFloor,
    ],
  );

  const focusStoryRequirement = useCallback(
    (requirement: StoryRequirement, storyId: string, pointId?: string) => {
      const points = requirement.live_map_points ?? [];
      const point = pointId
        ? points.find((entry) => entry.id === pointId)
        : points[0];

      if (!point) {
        return;
      }

      const targetMap =
        point.map?.normalized_name ??
        requirement.maps?.find((map) => map.id === point.map_id)
          ?.normalized_name ??
        requirement.maps?.[0]?.normalized_name ??
        normalizedName;
      const focus = getStoryMarkerId(storyId, point.id);
      requestMarkerFocus(focus, { x: point.x, y: point.z });

      selectPointFloor(point);

      if (targetMap === normalizedName) {
        setPanel((current) =>
          current?.type === "story" && current.id === storyId
            ? {
                ...current,
                objectiveId: null,
                requirementId: requirement.id,
                pointId: point.id,
              }
            : current,
        );

        if (focusedMarkerId !== focus) {
          replaceFocusParam(focus);
        }
        return;
      }

      setLocalFocusedMarkerId(null);
      setFocusTarget(null);
      setPanel(null);
      setSelectedStaticId(null);
      router.push(`/live-map/${targetMap}?focus=${encodeURIComponent(focus)}`, {
        scroll: false,
      });
    },
    [
      focusedMarkerId,
      normalizedName,
      replaceFocusParam,
      requestMarkerFocus,
      router,
      selectPointFloor,
    ],
  );

  const focusEventObjective = useCallback(
    (objective: EventObjective, eventId: string, pointId?: string) => {
      const point = pointId
        ? objective.live_map_points.find((entry) => entry.id === pointId)
        : objective.live_map_points[0];

      if (!point) {
        return;
      }

      const targetMap = point.map?.normalized_name ?? normalizedName;
      const focus = `event:${point.id}`;
      requestMarkerFocus(focus, { x: point.x, y: point.z });

      selectPointFloor(point);

      if (targetMap === normalizedName) {
        setPanel((current) =>
          current?.type === "event" && current.id === eventId
            ? {
                ...current,
                objectiveId: objective.objective_id,
                pointId: point.id,
              }
            : current,
        );

        if (focusedMarkerId !== focus) {
          replaceFocusParam(focus);
        }
        return;
      }

      setLocalFocusedMarkerId(null);
      setFocusTarget(null);
      setPanel(null);
      setSelectedStaticId(null);
      router.push(`/live-map/${targetMap}?focus=${encodeURIComponent(focus)}`, {
        scroll: false,
      });
    },
    [
      focusedMarkerId,
      normalizedName,
      replaceFocusParam,
      requestMarkerFocus,
      router,
      selectPointFloor,
    ],
  );

  const focusStaticPoint = useCallback(
    (entry: StaticEntry) => {
      const focus = `static:${entry.point.id}`;
      requestMarkerFocus(focus, { x: entry.point.x, y: entry.point.z });

      setSelectedStaticId(entry.id);
      setPanel((current) => (current?.type === "static" ? null : current));
      setExpandedStaticCategories(
        (current) => new Set([...current, entry.point.category || "other"]),
      );

      selectPointFloor(entry.point);

      if (focusedMarkerId !== focus) {
        replaceFocusParam(focus);
      }
    },
    [focusedMarkerId, replaceFocusParam, requestMarkerFocus, selectPointFloor],
  );

  function toggleSet(
    setter: React.Dispatch<React.SetStateAction<Set<string>>>,
    id: string,
  ) {
    setter((current) => {
      const next = new Set(current);

      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }

      return next;
    });
  }

  function toggleRightSection(section: "quest" | "story" | "event") {
    toggleSet(setExpandedRightSections, section);
  }

  function toggleAll(
    setter: React.Dispatch<React.SetStateAction<Set<string>>>,
    ids: string[],
  ) {
    setter((current) =>
      current.size === ids.length ? new Set() : new Set(ids),
    );
  }

  const openPanelForMarkerId = useCallback(
    async (
      markerId: string,
      {
        openDetailsPanel = true,
        openStaticPanel = false,
      }: { openDetailsPanel?: boolean; openStaticPanel?: boolean } = {},
    ) => {
      const { id, kind } = parseCanvasMarkerId(markerId);

      if (kind === "quest") {
        const point = data.quest_points.find((entry) => entry.id === id);
        if (point?.quest_info) {
          selectPointFloor(point);
          try {
            const info = await loadQuestDetail(
              point.quest_info.quest?.normalized_name ?? getQuestId(point),
            );
            if (openDetailsPanel) {
              setPanel({
                id: info.quest.id,
                info,
                pointId: point.id,
                type: "quest",
              });
            }
            return true;
          } catch {
            showNotice(copy.noItems);
            return false;
          }
        }
      }

      if (kind === "story") {
        const storyMarker = parseStoryMarkerPayload(id);
        const point = data.story_points.find(
          (entry) =>
            entry.id === storyMarker.pointId &&
            (!storyMarker.storyId || getStoryId(entry) === storyMarker.storyId),
        );
        if (point?.story_info) {
          selectPointFloor(point);
          try {
            const info = await loadStoryDetail(getStoryId(point));
            if (openDetailsPanel) {
              setPanel((current) => {
                if (
                  current?.type === "story" &&
                  current.id === info.story.id &&
                  current.pointId === point.id &&
                  current.objectiveId === point.objective_id &&
                  current.requirementId === point.requirement_id
                ) {
                  return current;
                }

                return {
                  id: info.story.id,
                  info,
                  objectiveId: point.objective_id,
                  pointId: point.id,
                  requirementId: point.requirement_id,
                  type: "story",
                };
              });
            }
            return true;
          } catch {
            showNotice(copy.noItems);
            return false;
          }
        }

        for (const storyDetail of getLoadedStoryDetails(
          panel,
          storyDetailCacheRef.current,
        )) {
          if (
            storyMarker.storyId &&
            storyDetail.story.id !== storyMarker.storyId
          ) {
            continue;
          }

          const requirementMatch = findStoryRequirementByPointId(
            storyDetail,
            storyMarker.pointId,
          );

          if (!requirementMatch) {
            continue;
          }

          selectPointFloor(requirementMatch.point);

          if (openDetailsPanel) {
            setPanel({
              id: storyDetail.story.id,
              info: storyDetail,
              objectiveId: null,
              pointId: requirementMatch.point.id,
              requirementId: requirementMatch.requirement.id,
              type: "story",
            });
          }
          return true;
        }
      }

      if (kind === "event") {
        const point = data.event_points.find((entry) => entry.id === id);
        if (point?.event_info) {
          selectPointFloor(point);
          try {
            const info = await loadEventDetail(getEventId(point));
            if (openDetailsPanel) {
              setPanel({
                id: info.event.id,
                info,
                objectiveId: point.objective_id,
                pointId: point.id,
                type: "event",
              });
            }
            return true;
          } catch {
            showNotice(copy.noItems);
            return false;
          }
        }
      }

      if (kind === "static") {
        const point = activeStaticPoints.find((entry) => entry.id === id);
        if (point) {
          setSelectedStaticId(point.id);
          selectPointFloor(point);
          setExpandedStaticCategories(
            (current) => new Set([...current, point.category || "other"]),
          );
          setPanel((current) =>
            openStaticPanel
              ? { id: point.id, point, type: "static" }
              : current?.type === "static"
                ? null
                : current,
          );
          return true;
        }
      }

      return false;
    },
    [
      copy.noItems,
      data.event_points,
      data.quest_points,
      activeStaticPoints,
      data.story_points,
      loadEventDetail,
      loadQuestDetail,
      loadStoryDetail,
      panel,
      selectPointFloor,
    ],
  );

  useEffect(() => {
    openPanelForMarkerIdRef.current = (markerId: string) =>
      openPanelForMarkerId(markerId);
  }, [openPanelForMarkerId]);

  const openPanelForMarker = useCallback(
    async (marker: LiveMapCanvasMarker) => {
      if (
        (marker.kind === "quest" ||
          marker.kind === "story" ||
          marker.kind === "event") &&
        !openMarkerDetailsOnMarkerClick
      ) {
        skipMarkerDetailAutoOpenRef.current = marker.id;
        setPanel(null);
        requestMarkerFocus(
          marker.id,
          { x: marker.x, y: marker.y },
          { moveView: false },
        );
        const opened = await openPanelForMarkerId(marker.id, {
          openDetailsPanel: false,
        });

        if (opened && focusedMarkerId !== marker.id) {
          replaceFocusParam(marker.id);
        }

        return;
      }

      requestMarkerFocus(
        marker.id,
        { x: marker.x, y: marker.y },
        { moveView: false },
      );
      const opened = await openPanelForMarkerId(marker.id);

      if (!opened || focusedMarkerId === marker.id) {
        return;
      }

      replaceFocusParam(marker.id);
    },
    [
      focusedMarkerId,
      openMarkerDetailsOnMarkerClick,
      openPanelForMarkerId,
      replaceFocusParam,
      requestMarkerFocus,
    ],
  );

  const clearFocusParam = useCallback(() => {
    setLocalFocusedMarkerId(null);
    setFocusTarget(null);
    const params = new URLSearchParams(searchParams.toString());
    params.delete("focus");
    const queryString = params.toString();

    startFocusRouteTransition(() => {
      router.replace(
        queryString
          ? `/live-map/${normalizedName}?${queryString}`
          : `/live-map/${normalizedName}`,
        { scroll: false },
      );
    });
  }, [normalizedName, router, searchParams, startFocusRouteTransition]);

  const closeDetailPanel = useCallback(() => {
    setPanel(null);

    if (focusedMarkerId) {
      clearFocusParam();
    }
  }, [clearFocusParam, focusedMarkerId]);

  const prepareListSelection = useCallback(
    (
      type: "event" | "quest" | "story",
      id: string,
      { clearFocus = true }: { clearFocus?: boolean } = {},
    ) => {
      if (panel?.type === type && panel.id === id) {
        return;
      }

      setCloseMarkerPopupRequest((value) => value + 1);

      if (clearFocus && focusedMarkerId) {
        clearFocusParam();
      }
    },
    [clearFocusParam, focusedMarkerId, panel],
  );

  useEffect(() => {
    if (!panel) {
      return;
    }

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeDetailPanel();
      }
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [closeDetailPanel, panel]);

  const clearFocusedMarker = useCallback(
    (markerId: string) => {
      if (focusedMarkerId !== markerId) {
        return;
      }

      clearFocusParam();
    },
    [clearFocusParam, focusedMarkerId],
  );

  const selectFloor = useCallback(
    (floorId: string) => {
      if (focusedMarkerId) {
        clearFocusParam();
      }

      setSelectedFloorId(floorId);
    },
    [clearFocusParam, focusedMarkerId],
  );

  const stepFloor = useCallback(
    (direction: "next" | "previous") => {
      const currentIndex = sortedFloors.findIndex(
        (floor) => floor.id === selectedFloor?.id,
      );

      if (currentIndex === -1) {
        return;
      }

      const nextIndex = currentIndex + (direction === "next" ? 1 : -1);
      const nextFloor = sortedFloors[nextIndex];

      if (nextFloor) {
        selectFloor(nextFloor.id);
      }
    },
    [selectFloor, selectedFloor?.id, sortedFloors],
  );

  function clearLiveMapSelection() {
    setPanel(null);
    setSelectedStaticId(null);
    setExpandedStaticCategories(new Set());
  }

  async function toggleQuestCompletionState(questId: string) {
    if (!accessToken) {
      showNotice(copy.loginRequired);
      return;
    }

    const previousCompleted = completedQuestIds;
    const nextCompleted = toggleQuestCompletion({
      checked: !completedQuestIds.includes(questId),
      completed: completedQuestIds,
      questById,
      questId,
    });

    setCompletedQuestIds(nextCompleted);
    setEnabledQuestIds((current) => {
      const next = new Set(current);

      if (nextCompleted.includes(questId)) {
        next.delete(questId);
      } else {
        next.add(questId);
      }

      return next;
    });
    setSavingQuestId(questId);
    try {
      const savedQuestList = await saveRoadmap(nextCompleted, accessToken);
      setCompletedQuestIds(
        savedQuestList.filter(
          (value): value is string => typeof value === "string",
        ),
      );
      showNotice(copy.saved);
    } catch {
      setCompletedQuestIds(previousCompleted);
      setEnabledQuestIds((current) => {
        const next = new Set(current);

        if (previousCompleted.includes(questId)) {
          next.delete(questId);
        } else {
          next.add(questId);
        }

        return next;
      });
      showNotice(copy.loginRequired);
    } finally {
      setSavingQuestId((current) => (current === questId ? null : current));
    }
  }

  async function openQuestDetail(normalizedQuestName: string) {
    setLoadingQuestNormalizedName(normalizedQuestName);

    try {
      const questDetail = await loadQuestDetail(normalizedQuestName);
      setPanel({
        id: questDetail.quest.id,
        info: questDetail,
        type: "quest",
      });
    } catch {
      showNotice(copy.noItems);
    } finally {
      setLoadingQuestNormalizedName((current) =>
        current === normalizedQuestName ? null : current,
      );
    }
  }

  async function openQuestSummaryPanel(entry: (typeof questEntries)[number]) {
    if (!entry.point.quest_info?.quest) {
      return;
    }

    prepareListSelection("quest", getQuestId(entry.point));
    setLoadingQuestNormalizedName(entry.point.quest_info.quest.normalized_name);

    try {
      const info = await loadQuestDetail(
        entry.point.quest_info.quest.normalized_name,
      );
      setPanel({
        id: info.quest.id,
        info,
        type: "quest",
      });
    } catch {
      showNotice(copy.noItems);
    } finally {
      setLoadingQuestNormalizedName((current) =>
        current === entry.point.quest_info?.quest?.normalized_name
          ? null
          : current,
      );
    }
  }

  async function openStorySummaryPanel(entry: (typeof storyEntries)[number]) {
    if (!entry.point.story_info) {
      return;
    }

    prepareListSelection("story", getStoryId(entry.point));

    try {
      const info = await loadStoryDetail(getStoryId(entry.point));
      setPanel({
        id: info.story.id,
        info,
        type: "story",
      });
    } catch {
      showNotice(copy.noItems);
    }
  }

  async function openEventSummaryPanel(entry: (typeof eventEntries)[number]) {
    if (!entry.point.event_info) {
      return;
    }

    const targetMap = entry.point.map?.normalized_name;
    const eventId = getEventId(entry.point);

    prepareListSelection("event", eventId, {
      clearFocus: !targetMap || targetMap === normalizedName,
    });

    if (targetMap && targetMap !== normalizedName) {
      const focus = `event:${entry.point.id}`;
      setLocalFocusedMarkerId(null);
      setFocusTarget(null);
      clearLiveMapSelection();
      router.push(`/live-map/${targetMap}?focus=${encodeURIComponent(focus)}`, {
        scroll: false,
      });
      return;
    }

    try {
      const info = await loadEventDetail(eventId);
      setPanel({
        id: info.event.id,
        info,
        type: "event",
      });
    } catch {
      showNotice(copy.noItems);
    }
  }

  useEffect(() => {
    setSelectedFloorId(defaultFloorId);
  }, [defaultFloorId, normalizedName]);

  const resetWebsocketLocation = useEffectEvent(() => {
    previousLocationEventRef.current = latestWebsocketLocation?.metadata?.replayed ? null : latestWebsocketLocation;
    setWhere("");
    setLocation(null);
  });

  useEffect(() => {
    resetWebsocketLocation();
  }, [normalizedName, locationSession]);

  const applyWebsocketLocation = useEffectEvent((event: NonNullable<typeof latestWebsocketLocation>) => {
    if (event.metadata?.replayed && latestRaidState?.value.map && latestRaidState.value.map !== normalizedName) return;
    if (!party.roomId) {
      setWhere(event.value);
      applyWhereText(event.value);
    }
  });

  useEffect(() => {
    if (!latestWebsocketLocation) {
      previousLocationEventRef.current = null;
      setLocation(null);
      return;
    }
    if (latestWebsocketLocation === previousLocationEventRef.current) return;

    previousLocationEventRef.current = latestWebsocketLocation;
    applyWebsocketLocation(latestWebsocketLocation);
  }, [latestWebsocketLocation, normalizedName, locationSession]);

  useEffect(() => {
    if (!party.roomId) return;
    const point = party.localPosition;
    const location = point?.mapName === normalizedName ? point.location : null;
    setLocation(location);
    if (location) {
      const floor = findFloorForLocation(sortedFloors, location);
      if (floor) setSelectedFloorId(floor.id);
    }
  }, [party.localPosition, party.roomId, normalizedName, sortedFloors]);

  const automaticRaidTimer = getAutomaticRaidTimer(latestRaidState?.value, normalizedName, Math.max(raidClock, Date.now()));
  const automaticBtrTimer = data.btr_routes?.length ? automaticRaidTimer : null;
  const automaticRaidEndsAt = automaticRaidTimer?.endsAt;

  useEffect(() => {
    if (automaticRaidEndsAt === undefined && manualBtrTimer?.startedAt == null) return;
    setRaidClock(Date.now());
    const interval = window.setInterval(() => setRaidClock(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [automaticRaidEndsAt, manualBtrTimer?.startedAt]);

  useEffect(() => {
    setManualBtrTimer(null);
    setIsBtrCorrectionOpen(false);
  }, [normalizedName, locationSession]);

  useEffect(() => {
    const raidState = latestRaidState?.value;
    if (!raidState) {
      return;
    }

    if (
      previousTransitCountRef.current !== null &&
      raidState.transit_count > previousTransitCountRef.current
    ) {
      setIsTransitDetected(true);
      window.setTimeout(() => setIsTransitDetected(false), 10000);
    }
    previousTransitCountRef.current = raidState.transit_count;
  }, [latestRaidState]);

  useEffect(() => {
    if (!hasLoadedPreferences || !autoDetectMap) return;
    const now = Date.now();
    const log = latestLogLocation;
    const raid = latestRaidState;
    const candidates: { map: string; key: string; time: number }[] = [];
    if (log?.value.map && Number.isFinite(Date.parse(log.value.observed_at)) && now - Date.parse(log.value.observed_at) <= 30000) {
      candidates.push({ map: log.value.map, key: `log:${log.metadata?.eventId ?? log.receivedAt}:${log.value.map}`, time: log.metadata?.publishedAt ?? log.receivedAt });
    }
    // Loading snapshots identify the map before the raid/timer becomes active.
    if (raid?.value.map) {
      const fresh = raid.value.raid_ends_at ? Date.parse(raid.value.raid_ends_at) > now : now - (raid.metadata?.publishedAt ?? raid.receivedAt) <= 60000;
      if (fresh) candidates.push({ map: raid.value.map, key: `raid:${raid.metadata?.eventId ?? raid.receivedAt}:${raid.value.map}`, time: raid.metadata?.publishedAt ?? raid.receivedAt });
    }
    const target = candidates.sort((a, b) => b.time - a.time)[0];
    if (!target || target.time < autoMapNavigationTime || target.key === autoMapNavigationEvent || !data.map_selector.some((entry) => entry.normalized_name === target.map)) return;
    setAutoMapNavigationEvent(target.key, target.time);
    if (target.map !== normalizedName) {
      clearLiveMapSelection();
      router.replace(`/live-map/${target.map}`, { scroll: false });
    }
  }, [autoDetectMap, hasLoadedPreferences, latestLogLocation, latestRaidState, autoMapNavigationEvent, autoMapNavigationTime, data.map_selector, normalizedName, router, setAutoMapNavigationEvent]);

  const raidRemainingText = automaticRaidTimer ? formatRaidRemaining(automaticRaidTimer.remainingSeconds) : null;
  const raidRemainingSeconds = manualBtrTimer
    ? manualBtrTimer.startedAt === null
      ? manualBtrTimer.remainingSeconds
      : Math.max(0, manualBtrTimer.remainingSeconds - Math.floor((raidClock - manualBtrTimer.startedAt) / 1000))
    : automaticBtrTimer?.remainingSeconds ?? null;

  useEffect(() => {
    if (!manualBtrTimer || raidRemainingSeconds === null) return;
    setManualBtrMinutes(
      String(Math.floor(raidRemainingSeconds / 60)).padStart(2, "0"),
    );
    setManualBtrSeconds(String(raidRemainingSeconds % 60).padStart(2, "0"));
  }, [manualBtrTimer, raidRemainingSeconds]);

  const btrRoutes = useMemo(() => data.btr_routes ?? [], [data.btr_routes]);
  const maximumBtrRaidSeconds = useMemo(
    () => Math.max(0, ...btrRoutes.map((route) => route.raid_duration_seconds)),
    [btrRoutes],
  );
  const btrStatuses = useMemo(
    () =>
      btrRoutes.map((route) => ({
        route,
        status: getBtrRouteStatus(route, raidRemainingSeconds),
      })),
    [btrRoutes, raidRemainingSeconds],
  );
  const visibleBtrRoutes = useMemo<LiveMapBtrRouteLayer[]>(() => {
    if (!isBtrVisible) return [];
    return btrRoutes
      .filter(
        (route) =>
          selectedBtrRouteId === null || selectedBtrRouteId === route.id,
      )
      .map((route) => ({
        color:
          BTR_ROUTE_COLORS[
            btrRoutes.findIndex((entry) => entry.id === route.id) %
              BTR_ROUTE_COLORS.length
          ],
        emphasized: selectedBtrRouteId === route.id,
        id: route.id,
        name: route.name,
        points: [...route.points].sort((a, b) => a.sort_order - b.sort_order),
        stops: [...route.stops]
          .sort((a, b) => a.visit_order - b.visit_order)
          .map((stop) => ({
            id: stop.id,
            label:
              locale === "ko"
                ? stop.name_ko
                : locale === "ja"
                  ? stop.name_ja
                  : stop.name_en,
            visitOrder: stop.visit_order,
            x: stop.x,
            z: stop.z,
          })),
      }));
  }, [btrRoutes, isBtrVisible, locale, selectedBtrRouteId]);
  const btrPredictions = useMemo<LiveMapBtrPrediction[]>(() => {
    if (!isBtrVisible) return [];
    return btrStatuses
      .filter(
        ({ route }) =>
          selectedBtrRouteId === null || selectedBtrRouteId === route.id,
      )
      .map(({ route, status }) => ({
        color:
          BTR_ROUTE_COLORS[
            btrRoutes.findIndex((entry) => entry.id === route.id) %
              BTR_ROUTE_COLORS.length
          ],
        emphasized: selectedBtrRouteId === route.id,
        label:
          locale === "ko" ? "예상" : locale === "ja" ? "予想" : "estimated",
        position: status.position,
        routeId: route.id,
        routeName: route.name.split(" ")[0] ?? route.name,
      }));
  }, [btrRoutes, btrStatuses, isBtrVisible, locale, selectedBtrRouteId]);

  const activeLogLocation = useMemo(() => {
    const value = latestLogLocation?.value;
    if (!value || value.map !== normalizedName) {
      return null;
    }

    const observedAt = new Date(value.observed_at).getTime();
    if (!Number.isFinite(observedAt) || raidClock - observedAt > 30_000) {
      return null;
    }

    return value;
  }, [latestLogLocation, normalizedName, raidClock]);

  useEffect(() => {
    if (!activeLogLocation) {
      return;
    }

    const matchedFloor = findFloorForLocation(sortedFloors, activeLogLocation);
    if (matchedFloor) {
      setSelectedFloorId(matchedFloor.id);
    }
  }, [activeLogLocation, sortedFloors]);

  useEffect(() => {
    if (!focusedMarkerId) {
      return;
    }

    if (skipMarkerDetailAutoOpenRef.current === focusedMarkerId) {
      skipMarkerDetailAutoOpenRef.current = null;
      return;
    }

    void openPanelForMarkerIdRef.current(focusedMarkerId);
  }, [focusedMarkerId]);

  function toggleBtrPanel() {
    if (isBtrPanelCollapsed) {
      setIsDrawingToolbarOpen(false);
      setIsViewSettingsOpen(false);
      setDrawingMode("hand");
    }
    setIsBtrPanelCollapsed((value) => !value);
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-gray-100 text-gray-950 dark:bg-[#1e2124] dark:text-white">
      <div className="flex h-[calc(100vh-4rem)] min-h-[720px] flex-col overflow-hidden">
        <header className="flex min-h-14 items-center gap-3 border-b border-gray-200 bg-white px-3 shadow-sm dark:border-[#3a3d41] dark:bg-[#1f2124]">
          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden items-center gap-2 text-sm font-black sm:flex">
              <MapPinned className="h-4 w-4 text-orange-500" />
              <span>{copy.title}</span>
            </div>
            <button
              type="button"
              aria-label={copy.guideDownload}
              title={`${copy.guideDownload} · ${copy.guideTitle}`}
              onClick={() => setIsGuideOpen(true)}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-md bg-orange-500 text-white transition hover:bg-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:ring-offset-2 focus:ring-offset-white dark:text-[#1e2124] dark:focus:ring-offset-[#1f2124] lg:w-auto lg:px-2.5"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span className="hidden text-xs font-bold lg:inline">
                {copy.guideDownload}
              </span>
            </button>
          </div>

          <div className="relative min-w-0 flex-1 sm:max-w-xl">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={where}
              onChange={(event) => setWhere(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  applyWhereText(where);
                }
              }}
              onPaste={handlePaste}
              placeholder={copy.placeholder}
              className="h-9 w-full rounded-md border border-gray-200 bg-gray-50 pl-9 pr-3 text-sm outline-none transition placeholder:text-gray-400 hover:bg-white focus:border-orange-400 focus:bg-white dark:border-[#3a3d41] dark:bg-[#2a2d31] dark:text-white dark:hover:bg-[#30343a] dark:focus:border-orange-400"
            />
          </div>



          {activeLogLocation ? (
            <div
              className="hidden h-9 shrink-0 items-center rounded-md border border-sky-200 bg-sky-50 px-2.5 text-xs font-bold text-sky-700 dark:border-sky-900 dark:bg-sky-950/60 dark:text-sky-300 lg:flex"
              title="30초 동안 유효한 EFT 로그 자동 위치"
            >
              로그 위치
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => applyWhereText(where)}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-orange-500 px-3 text-sm font-black text-white hover:bg-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:ring-offset-2 focus:ring-offset-white dark:text-[#1e2124] dark:focus:ring-offset-[#1f2124]"
          >
            <LocateFixed className="h-4 w-4" />
            <span className="hidden sm:inline">{copy.locate}</span>
          </button>

          <button
            type="button"
            aria-pressed={isLeftPanelOpen && isRightPanelOpen}
            aria-label={
              isLeftPanelOpen && isRightPanelOpen
                ? copy.collapseBothPanels
                : copy.expandBothPanels
            }
            title={
              isLeftPanelOpen && isRightPanelOpen
                ? copy.collapseBothPanels
                : copy.expandBothPanels
            }
            onClick={() => {
              const shouldOpen = !(isLeftPanelOpen && isRightPanelOpen);
              setIsLeftPanelOpen(shouldOpen);
              setIsRightPanelOpen(shouldOpen);
            }}
            className="hidden h-9 shrink-0 items-center justify-center rounded-md bg-orange-500 px-3 text-sm font-black text-white transition hover:bg-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:ring-offset-2 focus:ring-offset-white dark:text-[#1e2124] dark:focus:ring-offset-[#1f2124] md:inline-flex"
          >
            {isLeftPanelOpen && isRightPanelOpen ? (
              <ChevronsRightLeft className="mr-1 h-4 w-4 shrink-0" />
            ) : (
              <ChevronsLeftRight className="mr-1 h-4 w-4 shrink-0" />
            )}
            {isLeftPanelOpen && isRightPanelOpen
              ? copy.collapseBothPanels
              : copy.expandBothPanels}
          </button>
          <div className="flex h-9 w-[5.5rem] shrink-0 justify-end">
            {raidRemainingText ? (
              <div
                className="flex h-9 w-full items-center justify-center gap-1.5 tabular-nums rounded-md border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-bold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
                title={locale === "ko" ? "프로그램에서 확인한 레이드 잔여 시간" : locale === "ja" ? "プログラムから取得したレイド残り時間" : "Raid time remaining from the desktop app"}
                aria-label={locale === "ko" ? "자동 레이드 잔여 시간" : locale === "ja" ? "自動レイド残り時間" : "Automatic raid time remaining"}
              >
                <Clock3 className="h-4 w-4" />
                <span>
                  {raidRemainingText}
                </span>
              </div>
            ) : null}
          </div>
        </header>
        <LocationConnectionNotice locale={locale} />

        <div className="relative flex min-h-0 flex-1">
          {mobileSidebar ? (
            <button
              type="button"
              aria-label={copy.cancel}
              onClick={() => setMobileSidebar(null)}
              className="fixed inset-0 z-[790] bg-black/20 md:hidden"
            />
          ) : null}
          {!(party.open || party.placing) && (
            <button
              type="button"
              aria-expanded={mobileSidebar === "left"}
              aria-label={copy.expandSpawnPanel}
              onClick={() =>
                setMobileSidebar((current) =>
                  current === "left" ? null : "left",
                )
              }
              className="absolute left-3 top-20 z-[780] inline-flex h-10 w-10 items-center justify-center rounded-md border border-gray-200 bg-white/95 text-gray-700 shadow-lg backdrop-blur hover:text-orange-500 dark:border-[#3a3d41] dark:bg-[#1f2124]/95 dark:text-gray-200 md:hidden"
            >
              <PanelLeftOpen className="h-5 w-5" />
            </button>
          )}
          {!panel && !(party.open || party.placing) ? (
            <button
              type="button"
              aria-expanded={mobileSidebar === "right"}
              aria-label={copy.expandQuestPanel}
              onClick={() =>
                setMobileSidebar((current) =>
                  current === "right" ? null : "right",
                )
              }
              className={cn(
                "absolute right-3 z-[780] inline-flex h-10 w-10 items-center justify-center rounded-md border border-gray-200 bg-white/95 text-gray-700 shadow-lg backdrop-blur hover:text-orange-500 dark:border-[#3a3d41] dark:bg-[#1f2124]/95 dark:text-gray-200 md:hidden",
                "top-14",
              )}
            >
              <PanelRightOpen className="h-5 w-5" />
            </button>
          ) : null}
          {isTransitDetected ? (
            <div className="absolute left-1/2 top-3 z-[700] -translate-x-1/2 rounded-md border border-violet-300 bg-violet-50 px-4 py-2 text-sm font-bold text-violet-800 shadow-lg dark:border-violet-700 dark:bg-violet-950 dark:text-violet-200">
              트랜짓이 감지되었습니다. 도착한 맵을 확인하고 있습니다.
            </div>
          ) : null}
          <aside
            className={cn(
              "fixed inset-y-0 left-0 z-[800] w-[min(17rem,calc(100vw-4rem))] shrink-0 flex-col border-r border-gray-200 bg-white shadow-2xl transition-[width] duration-200 dark:border-[#3a3d41] dark:bg-[#1f2124] md:static md:z-auto md:flex md:shadow-none",
              mobileSidebar === "left" ? "flex" : "hidden",
              isLeftPanelOpen ? "md:w-60 lg:w-72" : "md:w-11",
            )}
          >
            <div
              className={cn(
                "flex h-11 shrink-0 items-center border-b border-gray-200 px-1.5 dark:border-[#3a3d41]",
                isLeftPanelOpen ? "justify-end" : "justify-center",
              )}
            >
              <button
                type="button"
                aria-expanded={isLeftPanelOpen}
                aria-label={
                  isLeftPanelOpen
                    ? copy.collapseSpawnPanel
                    : copy.expandSpawnPanel
                }
                title={
                  isLeftPanelOpen
                    ? copy.collapseSpawnPanel
                    : copy.expandSpawnPanel
                }
                onClick={() => {
                  if (mobileSidebar === "left") {
                    setMobileSidebar(null);
                    return;
                  }
                  setIsLeftPanelOpen((value) => !value);
                }}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-gray-500 transition hover:bg-gray-100 hover:text-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-400 dark:text-gray-300 dark:hover:bg-[#2a2d31] dark:hover:text-orange-400"
              >
                {isLeftPanelOpen ? (
                  <PanelLeftClose className="h-4 w-4" />
                ) : (
                  <PanelLeftOpen className="h-4 w-4" />
                )}
              </button>
            </div>

            <div
              className={cn(
                "min-h-0 flex-1 overflow-y-auto",
                !isLeftPanelOpen && mobileSidebar !== "left" && "hidden",
              )}
            >
              <PanelBlock>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsMapSelectorOpen((value) => !value)}
                    className="flex h-9 w-full items-center justify-between gap-2 rounded-md border border-gray-200 bg-gray-50 px-2 text-left text-sm font-bold text-gray-800 hover:border-orange-300 hover:text-orange-500 dark:border-[#3a3d41] dark:bg-[#2a2d31] dark:text-gray-200"
                  >
                    <span className="truncate">
                      {selectedMap
                        ? localizedName(
                            selectedMap as unknown as Record<string, unknown>,
                            locale,
                          )
                        : copy.map}
                    </span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 text-orange-500",
                        isMapSelectorOpen ? "rotate-180" : "",
                      )}
                    />
                  </button>
                  {isMapSelectorOpen ? (
                    <div className="absolute left-0 right-0 top-10 z-[500] max-h-72 overflow-y-auto rounded-md border border-gray-200 bg-white p-1 shadow-xl dark:border-[#3a3d41] dark:bg-[#1f2124]">
                      {data.map_selector.map((entry) => {
                        const isSelected =
                          entry.normalized_name === normalizedName;

                        return (
                          <button
                            key={entry.normalized_name}
                            type="button"
                            onClick={() => {
                              setIsMapSelectorOpen(false);
                              clearLiveMapSelection();
                              router.push(`/live-map/${entry.normalized_name}`);
                            }}
                            className={cn(
                              "flex h-8 w-full items-center rounded px-2 text-left text-sm",
                              isSelected
                                ? "bg-orange-500 font-black text-white dark:text-[#1e2124]"
                                : "text-gray-700 hover:bg-gray-100 hover:text-orange-500 dark:text-gray-200 dark:hover:bg-[#2a2d31]",
                            )}
                          >
                            <span className="truncate">
                              {localizedName(
                                entry as unknown as Record<string, unknown>,
                                locale,
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              </PanelBlock>

              <PanelBlock>
                <div className="space-y-1">
                  {sortedFloors.map((floor) => {
                    const isSelected = floor.id === selectedFloor?.id;

                    return (
                      <button
                        key={floor.id}
                        type="button"
                        onClick={() => selectFloor(floor.id)}
                        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-gray-100 dark:hover:bg-[#2a2d31]"
                      >
                        <span
                          className={cn(
                            "h-2.5 w-2.5 rounded-full",
                            isSelected
                              ? "bg-orange-500"
                              : "bg-gray-300 dark:bg-gray-600",
                          )}
                        />
                        <span
                          className={
                            isSelected
                              ? "font-bold text-orange-500"
                              : "text-gray-600 dark:text-gray-200"
                          }
                        >
                          {getFloorLabel(floor, locale)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </PanelBlock>

              <StaticPointSection
                allLabel={copy.allOnOff}
                enabledIds={enabledStaticIds}
                emptyLabel={copy.noItems}
                expandedCategories={expandedStaticCategories}
                groups={staticGroups}
                locale={locale}
                onOpen={focusStaticPoint}
                onSearchQueryChange={setStaticFilterQuery}
                onToggle={(id) => toggleSet(setEnabledStaticIds, id)}
                onToggleAll={() =>
                  toggleAll(
                    setEnabledStaticIds,
                    staticEntries.map((entry) => entry.id),
                  )
                }
                onToggleCategory={(category, ids) => {
                  setEnabledStaticIds((current) => {
                    const next = new Set(current);
                    const isCategoryEnabled = ids.every((id) => next.has(id));

                    ids.forEach((id) => {
                      if (isCategoryEnabled) {
                        next.delete(id);
                      } else {
                        next.add(id);
                      }
                    });

                    return next;
                  });
                }}
                onToggleCategoryOpen={(category) =>
                  toggleSet(setExpandedStaticCategories, category)
                }
                onSetCategoriesOpen={(categories, open) => {
                  setExpandedStaticCategories((current) => {
                    const next = new Set(current);

                    categories.forEach((category) => {
                      if (open) {
                        next.add(category);
                      } else {
                        next.delete(category);
                      }
                    });

                    return next;
                  });
                }}
                searchQuery={staticFilterQuery}
                selectedId={selectedStaticId}
                title={copy.staticPoints}
                copy={copy}
              />
            </div>
          </aside>

          <section
            className={cn(
              "relative isolate min-w-0 flex-1 bg-gray-200 dark:bg-[#15171a]",
              !areStaticLabelsVisible && "live-map-static-labels-hidden",
              isEyeComfortMode && "live-map-eye-comfort",
            )}
          >
            {selectedFloor && coordinateInfo ? (
              <LiveMapCanvas
                activeFloorId={selectedFloor.id}
                btrPredictions={btrPredictions}
                btrRoutes={visibleBtrRoutes}
                clearDrawingRequest={clearDrawingRequest}
                closePopupRequest={closeMarkerPopupRequest}
                coordinateInfo={coordinateInfo}
                drawingMode={drawingMode}
                focusedMarkerId={focusedMarkerId}
                focusRequestKey={focusRequestKey}
                focusTarget={focusTarget}
                floors={sortedFloors}
                highlightedGroup={highlightedMarkerGroup}
                isAutoPanLocked={isAutoPanLocked}
                isMarkerSimplified={isMarkerSimplified}
                location={location}
                logLocation={activeLogLocation}
                mapKey={normalizedName}
                preserveFocusOnPopupEscape={panel !== null}
                rotation={mapRotation}
                markers={canvasMarkers}
                onMarkerClick={(marker) => {
                  if (marker.kind === "party") {
                    if (marker.partyTemporary) {
                      party.setOpen(true);
                      return;
                    }
                    party.setPoint(null);
                    party.setPlacing(false);
                    party.setEditingId(marker.id.slice(6));
                    party.setOpen(true);
                  } else {
                    void openPanelForMarker(marker);
                  }
                }}
                onMapClick={(position) => {
                  if (
                    party.placing &&
                    !party.busy &&
                    party.connected &&
                    drawingMode === "hand"
                  ) {
                    party.setPoint({ floor_id: selectedFloor.id, ...position });
                    party.setPlacing(false);
                    party.setOpen(true);
                  } else {
                    clearFocusParam();
                  }
                }}
                onFloorStep={stepFloor}
                onMousePositionChange={setMousePosition}
                onFocusedMarkerClose={clearFocusedMarker}
                onPopupImageClick={openImagePopup}
                undoDrawingRequest={undoDrawingRequest}
              />
            ) : (
              <div className="flex h-full items-center justify-center p-6 text-center text-sm text-gray-500 dark:text-gray-400">
                {selectedFloor ? copy.noCoordinateInfo : copy.noFloors}
              </div>
            )}

            <LiveMapPartyPanel
                key={normalizedName}
                party={party}
                locale={locale}
                floors={sortedFloors}
                activeFloorId={selectedFloor?.id ?? ""}
                onPlace={() => {
                  setDrawingMode("hand");
                  party.setPoint(null);
                  party.setEditingId(null);
                  party.setPlacing(true);
                  party.setOpen(false);
                }}
                onFocus={(marker) => {
                  setSelectedFloorId(marker.floor_id);
                  setFocusTarget({
                    id: `party:${marker.id}`,
                    key: Date.now(),
                    moveView: true,
                    x: marker.x,
                    y: marker.z,
                  });
                  setLocalFocusedMarkerId(`party:${marker.id}`);
                  party.setOpen(false);
                }}
              />
            <LiveMapChatPanel party={party} locale={locale} />

            {notice ? (
              <div
                role="status"
                className="pointer-events-none absolute left-1/2 top-3 z-[1100] -translate-x-1/2 rounded-md border border-orange-300 bg-white/95 px-4 py-2 text-sm font-bold text-orange-600 shadow-lg backdrop-blur dark:border-orange-500/50 dark:bg-[#1f2124]/95 dark:text-orange-400"
              >
                {notice}
              </div>
            ) : null}

            {btrRoutes.length > 0 ? (
              <div
                className={cn(
                  "absolute left-3 right-3 top-14 z-[1000] w-auto rounded-xl border border-gray-200 bg-white/95 shadow-xl backdrop-blur dark:border-[#3a3d41] dark:bg-[#1f2124]/95 sm:left-auto sm:right-3 sm:w-[min(22rem,calc(100%-1.5rem))]",
                  (isDrawingToolbarOpen || isViewSettingsOpen) && "hidden",
                )}
              >
                <div className="flex items-center gap-2 border-b border-gray-200 p-3 dark:border-[#3a3d41]">
                  <button
                    type="button"
                    aria-expanded={!isBtrPanelCollapsed}
                    onClick={toggleBtrPanel}
                    className="flex min-w-0 flex-1 items-center gap-2 rounded-md text-left focus:outline-none focus:ring-2 focus:ring-orange-400"
                  >
                    <BusFront className="h-4 w-4 shrink-0 text-orange-500" />
                    <strong className="min-w-0 flex-1 text-sm">
                      BTR{" "}
                      {locale === "ko"
                        ? "예상 경로"
                        : locale === "ja"
                          ? "予想ルート"
                          : "Estimated routes"}
                    </strong>
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isBtrVisible}
                    aria-label={
                      locale === "ko"
                        ? "BTR 예상 경로 표시"
                        : locale === "ja"
                          ? "BTR予想ルートを表示"
                          : "Show BTR estimated routes"
                    }
                    onClick={() => setIsBtrVisible((value) => !value)}
                    className={cn(
                      "relative h-7 w-14 shrink-0 rounded-full border p-0.5 text-[9px] font-black transition-colors focus:outline-none focus:ring-2 focus:ring-orange-400 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-[#1f2124]",
                      isBtrVisible
                        ? "border-emerald-600 bg-emerald-500 text-white"
                        : "border-gray-300 bg-gray-200 text-gray-600 dark:border-[#4a4e54] dark:bg-[#34383e] dark:text-gray-200",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute top-1/2 -translate-y-1/2",
                        isBtrVisible ? "left-1.5" : "right-1",
                      )}
                    >
                      {isBtrVisible ? "ON" : "OFF"}
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm ring-1 ring-black/10 transition-transform",
                        isBtrVisible ? "translate-x-7" : "translate-x-0",
                      )}
                    />
                  </button>
                  <button
                    type="button"
                    aria-expanded={!isBtrPanelCollapsed}
                    aria-label={
                      isBtrPanelCollapsed
                        ? locale === "ko"
                          ? "BTR 패널 펼치기"
                          : "Expand BTR panel"
                        : locale === "ko"
                          ? "BTR 패널 접기"
                          : "Collapse BTR panel"
                    }
                    onClick={toggleBtrPanel}
                    className="grid h-7 w-7 place-items-center rounded-md text-gray-500 transition hover:bg-gray-100 hover:text-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-400 dark:text-gray-300 dark:hover:bg-[#30343a]"
                  >
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 transition-transform",
                        !isBtrPanelCollapsed && "rotate-180",
                      )}
                    />
                  </button>
                </div>
                {isBtrVisible && !isBtrPanelCollapsed ? (
                  <div className="max-h-[min(19rem,45vh)] space-y-2 overflow-y-auto p-3 text-xs font-semibold">
                    <p className="text-xs font-bold leading-5 text-gray-600 dark:text-gray-300">
                      {locale === "ko"
                        ? "가능한 후보 노선입니다. 스폰 편차와 플레이어 상호작용에 따라 실제 시간과 다를 수 있습니다."
                        : locale === "ja"
                          ? "候補ルートです。スポーンの変動やプレイヤーの操作により時間がずれる場合があります。"
                          : "Possible routes only. Timing may vary due to spawn variance and player interaction."}
                    </p>
                    <form
                      aria-label={locale === "ko" ? "BTR 타이머" : locale === "ja" ? "BTRタイマー" : "BTR timer"}
                      data-btr-timer-source={manualBtrTimer ? "manual" : automaticBtrTimer ? "auto" : "waiting"}
                      data-btr-remaining-seconds={raidRemainingSeconds ?? undefined}
                      onSubmit={(event) => {
                        event.preventDefault();
                        const minutes = Number(manualBtrMinutes);
                        const seconds = Number(manualBtrSeconds);
                        if (
                          !Number.isFinite(minutes) ||
                          !Number.isFinite(seconds)
                        )
                          return;
                        const remainingSeconds = Math.max(
                          0,
                          Math.min(
                            maximumBtrRaidSeconds,
                            Math.floor(minutes) * 60 +
                              Math.min(59, Math.floor(seconds)),
                          ),
                        );
                        setManualBtrTimer({
                          remainingSeconds,
                          startedAt: Date.now(),
                        });
                        setRaidClock(Date.now());
                      }}
                      className="rounded-lg border border-gray-200 bg-gray-50 p-2.5 dark:border-[#3a3d41] dark:bg-[#24272c]"
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400">
                          {locale === "ko"
                            ? "현재 레이드 잔여 시간"
                            : locale === "ja"
                              ? "現在のレイド残り時間"
                              : "Current raid time remaining"}
                        </span>
                        <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                          {manualBtrTimer
                            ? locale === "ko" ? (manualBtrTimer.startedAt === null ? "수동 · 일시정지" : "수동") : locale === "ja" ? "手動" : "MANUAL"
                            : automaticBtrTimer ? locale === "ko" ? "자동" : locale === "ja" ? "自動" : "AUTO"
                            : locale === "ko" ? "수동 대기" : locale === "ja" ? "手動待機" : "MANUAL READY"}
                        </span>
                      </div>
                      {raidRemainingSeconds !== null && <p className="mb-2 font-mono text-3xl font-bold tabular-nums tracking-tight text-gray-900 dark:text-gray-100">{formatRaidRemaining(raidRemainingSeconds)}</p>}
                      {automaticBtrTimer && !manualBtrTimer && <button type="button" aria-expanded={isBtrCorrectionOpen} onClick={() => {
                        if (!isBtrCorrectionOpen) {
                          setManualBtrMinutes(String(Math.floor(automaticBtrTimer.remainingSeconds / 60)).padStart(2, "0"));
                          setManualBtrSeconds(String(automaticBtrTimer.remainingSeconds % 60).padStart(2, "0"));
                        }
                        setIsBtrCorrectionOpen((value) => !value);
                      }} className="rounded px-1 py-1 text-xs font-semibold text-gray-600 underline underline-offset-2 hover:text-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-gray-300 dark:hover:text-orange-400">{isBtrCorrectionOpen ? locale === "ko" ? "보정 닫기" : locale === "ja" ? "調整を閉じる" : "Close correction" : locale === "ko" ? "시간 보정" : locale === "ja" ? "時間を調整" : "Adjust time"}</button>}
                      {manualBtrTimer && automaticBtrTimer && <button type="button" onClick={() => { setManualBtrTimer(null); setIsBtrCorrectionOpen(false); setRaidClock(Date.now()); }} className="mb-2 rounded px-1 py-1 text-xs font-bold text-sky-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-sky-300">{locale === "ko" ? "자동으로 돌아가기" : locale === "ja" ? "自動に戻る" : "Return to automatic"}</button>}
                      {(!automaticBtrTimer || manualBtrTimer || isBtrCorrectionOpen) && <>
                      <p className="mb-2 text-[11px] font-medium leading-4 text-gray-500 dark:text-gray-400">{automaticBtrTimer ? locale === "ko" ? "게임의 남은 시간과 차이가 있으면 보정해 주세요. 수동 시작 후에는 입력한 시간이 우선합니다." : locale === "ja" ? "ゲームの残り時間に合わせて調整してください。手動開始後は入力時間を優先します。" : "Adjust to match the game. Starting manually overrides automatic timing." : locale === "ko" ? "자동 타이머를 기다리거나 잔여 시간을 직접 입력해 주세요." : locale === "ja" ? "自動タイマーを待つか、残り時間を入力してください。" : "Wait for automatic timing or enter the time remaining."}</p>
                      <div className="flex items-center gap-1.5">
                        <input
                          aria-label={locale === "ko" ? "분" : "Minutes"}
                          inputMode="numeric"
                          value={manualBtrMinutes}
                          onChange={(event) =>
                            setManualBtrMinutes(
                              event.currentTarget.value
                                .replace(/\D/g, "")
                                .slice(0, 2),
                            )
                          }
                          className="h-9 w-12 rounded-md border border-gray-200 bg-white text-center font-mono text-sm font-black outline-none focus:border-orange-400 dark:border-[#3a3d41] dark:bg-[#17191c]"
                          placeholder="00"
                        />
                        <span className="font-black text-gray-400">:</span>
                        <input
                          aria-label={locale === "ko" ? "초" : "Seconds"}
                          inputMode="numeric"
                          value={manualBtrSeconds}
                          onChange={(event) =>
                            setManualBtrSeconds(
                              event.currentTarget.value
                                .replace(/\D/g, "")
                                .slice(0, 2),
                            )
                          }
                          className="h-9 w-12 rounded-md border border-gray-200 bg-white text-center font-mono text-sm font-black outline-none focus:border-orange-400 dark:border-[#3a3d41] dark:bg-[#17191c]"
                          placeholder="00"
                        />
                        <button
                          type="submit"
                          className="h-9 flex-1 rounded-md bg-orange-500 px-3 text-xs font-black text-white transition hover:bg-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-400 dark:text-[#1e2124]"
                        >
                          {locale === "ko"
                            ? "수동 시작"
                            : locale === "ja"
                              ? "手動開始"
                              : "Start manual"}
                        </button>
                      </div>
                      <div className="mt-2 grid grid-cols-4 gap-1">
                        {[40, 35, 30, 25, 20, 15, 10, 5]
                          .filter(
                            (minute) => minute * 60 <= maximumBtrRaidSeconds,
                          )
                          .map((minute) => (
                            <button
                              key={minute}
                              type="button"
                              onClick={() => {
                                setManualBtrMinutes(
                                  String(minute).padStart(2, "0"),
                                );
                                setManualBtrSeconds("00");
                                setManualBtrTimer({
                                  remainingSeconds: minute * 60,
                                  startedAt: Date.now(),
                                });
                                setRaidClock(Date.now());
                              }}
                              className="min-w-[3.25rem] flex-1 rounded bg-gray-200 py-1 text-[10px] font-black text-gray-600 hover:bg-orange-100 hover:text-orange-600 dark:bg-[#34383e] dark:text-gray-200 dark:hover:bg-orange-500/15 dark:hover:text-orange-300"
                            >
                              {minute}:00
                            </button>
                          ))}
                      </div>
                      </>}
                      {manualBtrTimer ? (
                        <div className="mt-2 grid grid-cols-5 gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const remainingSeconds =
                                raidRemainingSeconds ??
                                manualBtrTimer.remainingSeconds;
                              setManualBtrTimer({
                                remainingSeconds,
                                startedAt:
                                  manualBtrTimer.startedAt === null
                                    ? Date.now()
                                    : null,
                              });
                              setRaidClock(Date.now());
                            }}
                            className="rounded border border-orange-300 bg-orange-50 py-1 text-[10px] font-black text-orange-700 hover:bg-orange-100 dark:border-orange-500/40 dark:bg-orange-500/10 dark:text-orange-300"
                          >
                            {manualBtrTimer.startedAt === null
                              ? locale === "ko"
                                ? "재개"
                                : "RESUME"
                              : locale === "ko"
                                ? "정지"
                                : "PAUSE"}
                          </button>
                          {[60, 10, -10, -60].map((delta) => (
                            <button
                              key={delta}
                              type="button"
                              onClick={() => {
                                const current =
                                  raidRemainingSeconds ??
                                  manualBtrTimer.remainingSeconds;
                                const remainingSeconds = Math.max(
                                  0,
                                  Math.min(
                                    maximumBtrRaidSeconds,
                                    current + delta,
                                  ),
                                );
                                setManualBtrTimer({
                                  remainingSeconds,
                                  startedAt:
                                    manualBtrTimer.startedAt === null
                                      ? null
                                      : Date.now(),
                                });
                                setRaidClock(Date.now());
                              }}
                              className="rounded border border-gray-200 bg-white py-1 font-mono text-[10px] font-black text-gray-600 hover:border-orange-300 hover:text-orange-500 dark:border-[#3a3d41] dark:bg-[#17191c] dark:text-gray-200"
                            >
                              {delta > 0 ? "+" : "−"}
                              {Math.abs(delta) === 60 ? "1m" : "10s"}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </form>
                    <div
                      className="flex flex-wrap gap-1"
                      role="group"
                      aria-label="BTR route filter"
                    >
                      <button
                        type="button"
                        aria-pressed={selectedBtrRouteId === null}
                        onClick={() => setSelectedBtrRouteId(null)}
                        className={cn(
                          "rounded-md px-2.5 py-1 text-[11px] font-black transition focus:outline-none focus:ring-2 focus:ring-orange-400",
                          selectedBtrRouteId === null
                            ? "bg-orange-500 text-white dark:text-[#1e2124]"
                            : "bg-gray-100 text-gray-600 hover:text-orange-500 dark:bg-[#30343a] dark:text-gray-200",
                        )}
                      >
                        {locale === "ko"
                          ? "전체"
                          : locale === "ja"
                            ? "すべて"
                            : "All"}
                      </button>
                      {btrRoutes.map((route) => (
                        <button
                          key={route.id}
                          type="button"
                          aria-pressed={selectedBtrRouteId === route.id}
                          onClick={() => setSelectedBtrRouteId(route.id)}
                          className={cn(
                            "rounded-md px-2.5 py-1 text-[11px] font-black transition focus:outline-none focus:ring-2 focus:ring-orange-400",
                            selectedBtrRouteId === route.id
                              ? "bg-orange-500 text-white dark:text-[#1e2124]"
                              : "bg-gray-100 text-gray-600 hover:text-orange-500 dark:bg-[#30343a] dark:text-gray-200",
                          )}
                        >
                          {route.name.split(" ")[0]}
                        </button>
                      ))}
                    </div>
                    {btrStatuses.map(({ route, status }) => {
                      const color =
                        BTR_ROUTE_COLORS[
                          btrRoutes.findIndex(
                            (entry) => entry.id === route.id,
                          ) % BTR_ROUTE_COLORS.length
                        ];
                      const enabled =
                        selectedBtrRouteId === null ||
                        selectedBtrRouteId === route.id;
                      const stopName = status.nextStop
                        ? locale === "ko"
                          ? status.nextStop.name_ko
                          : locale === "ja"
                            ? status.nextStop.name_ja
                            : status.nextStop.name_en
                        : null;
                      const currentStopName = status.currentStop
                        ? locale === "ko"
                          ? status.currentStop.name_ko
                          : locale === "ja"
                            ? status.currentStop.name_ja
                            : status.currentStop.name_en
                        : null;
                      const previousStopName = status.previousStop
                        ? locale === "ko"
                          ? status.previousStop.name_ko
                          : locale === "ja"
                            ? status.previousStop.name_ja
                            : status.previousStop.name_en
                        : null;
                      const variance =
                        status.etaSeconds === null
                          ? null
                          : route.timing_variance_seconds;
                      return (
                        <button
                          key={route.id}
                          type="button"
                          aria-pressed={selectedBtrRouteId === route.id}
                          onClick={() => setSelectedBtrRouteId(route.id)}
                          className={cn(
                            "w-full rounded-lg border p-2.5 text-left transition focus:outline-none focus:ring-2 focus:ring-orange-400",
                            enabled
                              ? "border-gray-200 bg-gray-50 dark:border-[#3a3d41] dark:bg-[#292c31]"
                              : "border-transparent bg-gray-100 opacity-45 dark:bg-[#17191c]",
                          )}
                        >
                          <span className="flex items-center gap-2 text-xs font-black">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: color }}
                            />
                            {route.name}
                          </span>
                          <span className="mt-1 block pl-[18px] text-xs font-semibold leading-5 text-gray-700 dark:text-gray-200">
                            {status.kind === "unknown" ? (
                              locale === "ko" ? (
                                "레이드 시작 후 예상 위치를 확인할 수 있습니다"
                              ) : (
                                "Estimated position is available after the raid starts"
                              )
                            ) : status.kind === "not-spawned" ? (
                              `${locale === "ko" ? "BTR 생성 전 · 예상 생성까지" : "Not spawned · Spawn ETA"} ${formatBtrTime(status.etaSeconds ?? 0)}`
                            ) : status.kind === "stopped" ? (
                              `${locale === "ko" ? "정차 중" : "Stopped"} · ${currentStopName ?? "-"}${status.departureSeconds !== null ? ` · ${locale === "ko" ? "출발까지" : "Departs in"} ${formatBtrTime(status.departureSeconds)}` : ""}`
                            ) : status.kind === "moving" ? (
                              <>
                                <span>
                                  {locale === "ko" ? "이동 중" : "Moving"}{" "}
                                  ·{" "}
                                </span>
                                <span className="font-black text-sky-700 dark:text-sky-300">
                                  {previousStopName ?? "START"}
                                </span>
                                <span className="px-1 font-black text-gray-400">
                                  →
                                </span>
                                <span className="font-black text-orange-600 dark:text-orange-300">
                                  {stopName ?? "-"}
                                </span>
                                {status.etaSeconds !== null &&
                                variance !== null ? (
                                  <span>{` · ETA ${formatBtrTime(Math.max(0, status.etaSeconds - variance))}–${formatBtrTime(status.etaSeconds + variance)} · ±${formatBtrTime(variance)}`}</span>
                                ) : null}
                              </>
                            ) : locale === "ko" ? (
                              "운행 종료"
                            ) : (
                              "Route finished"
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ) : null}

            <div
              ref={mapToolbarRef}
              className={cn(
                "absolute top-3 z-[1000] flex items-center gap-2",
                "right-[13.75rem]",
              )}
            >
              <button
                type="button"
                aria-label={`${copy.rotateMap} (${mapRotation}°)`}
                title={`${copy.rotateMap} (${mapRotation}°)`}
                onClick={rotateMap}
                disabled={isMapRotating}
                className="inline-flex h-9 items-center gap-2 rounded-md border border-gray-200 bg-white/90 px-3 text-xs font-black text-gray-700 shadow-lg backdrop-blur transition hover:border-orange-300 hover:text-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-400 disabled:cursor-wait disabled:opacity-70 dark:border-[#3a3d41] dark:bg-[#1f2124]/90 dark:text-gray-200 dark:hover:border-orange-500 dark:hover:text-orange-400"
              >
                <RotateCw
                  className={cn(
                    "h-4 w-4 transition-transform duration-200 motion-reduce:transition-none",
                    isMapRotating && "rotate-90",
                  )}
                />
                <span className="hidden 2xl:inline">
                  {copy.rotation} {mapRotation}°
                </span>
              </button>

              <button
                type="button"
                aria-expanded={isDrawingToolbarOpen}
                aria-label={copy.drawingTools}
                title={copy.drawingTools}
                onClick={() => {
                  setIsBtrPanelCollapsed(true);
                  setIsViewSettingsOpen(false);
                  setIsDrawingToolbarOpen((value) => {
                    if (value) {
                      setDrawingMode("hand");
                    }

                    return !value;
                  });
                }}
                className={cn(
                  "inline-flex h-9 items-center gap-2 rounded-md border px-3 text-xs font-black shadow-lg backdrop-blur transition focus:outline-none focus:ring-2 focus:ring-orange-400",
                  isDrawingToolbarOpen
                    ? "border-orange-400 bg-orange-500 text-white hover:bg-orange-600 dark:text-[#1e2124]"
                    : "border-gray-200 bg-white/90 text-gray-700 hover:border-orange-300 hover:text-orange-500 dark:border-[#3a3d41] dark:bg-[#1f2124]/90 dark:text-gray-200 dark:hover:border-orange-500 dark:hover:text-orange-400",
                )}
              >
                <Pencil className="h-4 w-4" />
                <span className="hidden 2xl:inline">{copy.drawing}</span>
              </button>

              <button
                type="button"
                aria-expanded={isViewSettingsOpen}
                aria-haspopup="menu"
                aria-label={copy.viewSettings}
                title={copy.viewSettings}
                onClick={() => {
                  setIsBtrPanelCollapsed(true);
                  setIsDrawingToolbarOpen(false);
                  setDrawingMode("hand");
                  setIsViewSettingsOpen(!isViewSettingsOpen);
                }}
                className={cn(
                  "inline-flex h-9 items-center gap-2 rounded-md border px-3 text-xs font-black shadow-lg backdrop-blur transition focus:outline-none focus:ring-2 focus:ring-orange-400",
                  isViewSettingsOpen
                    ? "border-orange-400 bg-orange-500 text-white hover:bg-orange-600 dark:text-[#1e2124]"
                    : "border-gray-200 bg-white/90 text-gray-700 hover:border-orange-300 hover:text-orange-500 dark:border-[#3a3d41] dark:bg-[#1f2124]/90 dark:text-gray-200 dark:hover:border-orange-500 dark:hover:text-orange-400",
                )}
              >
                <Settings2 className="h-4 w-4" />
                <span className="hidden 2xl:inline">{copy.viewSettings}</span>
              </button>

              {isViewSettingsOpen ? (
                <div
                  role="menu"
                  aria-label={copy.viewSettings}
                  className="absolute right-0 top-11 max-h-[calc(100dvh-9rem)] w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto overscroll-contain rounded-lg border border-gray-200 bg-white/95 p-2 shadow-xl backdrop-blur dark:border-[#3a3d41] dark:bg-[#1f2124]/95"
                >
                  <ViewSettingButton
                    checked={keepScreenAwake}
                    icon={MonitorUp}
                    label={copy.keepScreenAwake}
                    onClick={() => setKeepScreenAwake((value) => !value)}
                  />
                  {keepScreenAwake && (
                    <p role="status" className="px-3 pb-2 text-xs text-gray-600 dark:text-gray-300">
                      {copy.wakeLockStatus[screenWakeLockStatus]}
                    </p>
                  )}
                  <ViewSettingButton
                    checked={isEyeComfortMode}
                    icon={Leaf}
                    label={
                      isEyeComfortMode ? copy.eyeComfortOn : copy.eyeComfortOff
                    }
                    onClick={() => setIsEyeComfortMode((value) => !value)}
                  />
                  <ViewSettingButton
                    checked={isMarkerSimplified}
                    icon={CircleDot}
                    label={
                      isMarkerSimplified
                        ? copy.markersSimplified
                        : copy.markersDetailed
                    }
                    onClick={() => setIsMarkerSimplified((value) => !value)}
                  />
                  <ViewSettingButton
                    checked={areStaticLabelsVisible}
                    icon={areStaticLabelsVisible ? Eye : EyeOff}
                    label={
                      areStaticLabelsVisible
                        ? copy.mapLabelsShown
                        : copy.mapLabelsHidden
                    }
                    onClick={() => setAreStaticLabelsVisible((value) => !value)}
                  />
                  <ViewSettingButton
                    checked={autoDetectMap}
                    icon={MapPinned}
                    label={locale === "ko" ? "지도 자동 전환" : locale === "ja" ? "マップの自動切替" : "Switch to detected map"}
                    onClick={() => {
                      if (!autoDetectMap) setAutoMapNavigationEvent(null);
                      setAutoDetectMap((value) => !value);
                    }}
                  />
                  <ViewSettingButton
                    checked={isAutoPanLocked}
                    icon={isAutoPanLocked ? Lock : Unlock}
                    label={
                      isAutoPanLocked
                        ? copy.autoMoveLocked
                        : copy.autoMoveUnlocked
                    }
                    onClick={() => setIsAutoPanLocked((value) => !value)}
                  />
                  <ViewSettingButton
                    checked={openMarkerDetailsOnMarkerClick}
                    icon={PanelRightOpen}
                    label={
                      openMarkerDetailsOnMarkerClick
                        ? copy.questDetailsOn
                        : copy.questDetailsOff
                    }
                    onClick={() =>
                      setOpenMarkerDetailsOnMarkerClick((value) => !value)
                    }
                  />
                  <div className="rounded-md px-3 py-2.5 text-gray-700 dark:text-gray-200">
                    <p className="mb-2 text-sm font-bold">
                      {locale === "ko"
                        ? "층 구분 강도"
                        : locale === "ja"
                          ? "階の区別の強さ"
                          : "Floor separation"}
                    </p>
                    <div
                      role="group"
                      aria-label={
                        locale === "ko"
                          ? "층 구분 강도"
                          : locale === "ja"
                            ? "階の区別の強さ"
                            : "Floor separation"
                      }
                      className="grid grid-cols-3 gap-1"
                    >
                      {(
                        [
                          ["low", "약하게", "弱", "Low", "80·60·40%"],
                          ["medium", "보통", "中", "Medium", "70·40·20%"],
                          ["high", "강하게", "強", "High", "50·25·10%"],
                        ] as const
                      ).map(([value, ko, ja, en, levels]) => (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={floorSeparationIntensity === value}
                          onClick={() => setFloorSeparationIntensity(value)}
                          className={cn(
                            "rounded-md border px-1.5 py-2 text-center transition focus:outline-none focus:ring-2 focus:ring-orange-400",
                            floorSeparationIntensity === value
                              ? "border-orange-400 bg-orange-50 text-orange-700 dark:border-orange-500 dark:bg-orange-950 dark:text-orange-300"
                              : "border-gray-200 bg-white text-gray-600 hover:border-orange-300 dark:border-[#3a3d41] dark:bg-[#26292d] dark:text-gray-300",
                          )}
                        >
                          <span className="block text-xs font-bold">
                            {locale === "ko" ? ko : locale === "ja" ? ja : en}
                          </span>
                          <span className="mt-0.5 block text-[9px] opacity-70">
                            {levels}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}

              {isDrawingToolbarOpen ? (
                <div className="absolute right-0 top-11 flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white/95 p-2 shadow-xl backdrop-blur dark:border-[#3a3d41] dark:bg-[#1f2124]/95">
                  <button
                    type="button"
                    aria-label={copy.panMap}
                    title={copy.panMap}
                    onClick={() => setDrawingMode("hand")}
                    className={cn(
                      "inline-flex h-8 w-8 items-center justify-center rounded-md border transition focus:outline-none focus:ring-2 focus:ring-orange-400",
                      drawingMode === "hand"
                        ? "border-orange-400 bg-orange-500 text-white dark:text-[#1e2124]"
                        : "border-gray-200 text-gray-600 hover:text-orange-500 dark:border-[#3a3d41] dark:text-gray-200",
                    )}
                  >
                    <Hand className="h-4 w-4" />
                  </button>
                  {(["red", "blue"] as const).map((colorMode) => (
                    <button
                      key={colorMode}
                      type="button"
                      aria-label={
                        colorMode === "red" ? copy.redPen : copy.bluePen
                      }
                      title={colorMode === "red" ? copy.redPen : copy.bluePen}
                      onClick={() => setDrawingMode(colorMode)}
                      className={cn(
                        "inline-flex h-8 w-8 items-center justify-center rounded-md border transition focus:outline-none focus:ring-2 focus:ring-orange-400",
                        drawingMode === colorMode
                          ? "border-white ring-2 ring-gray-700 dark:ring-white"
                          : "border-gray-200 dark:border-[#3a3d41]",
                      )}
                    >
                      <span
                        className={cn(
                          "h-4 w-4 rounded-full",
                          colorMode === "red" ? "bg-red-500" : "bg-blue-500",
                        )}
                      />
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-label={copy.eraser}
                    title={copy.eraser}
                    onClick={() => setDrawingMode("erase")}
                    className={cn(
                      "inline-flex h-8 w-8 items-center justify-center rounded-md border transition focus:outline-none focus:ring-2 focus:ring-orange-400",
                      drawingMode === "erase"
                        ? "border-orange-400 bg-orange-500 text-white dark:text-[#1e2124]"
                        : "border-gray-200 text-gray-600 hover:text-orange-500 dark:border-[#3a3d41] dark:text-gray-200",
                    )}
                  >
                    <Eraser className="h-4 w-4" />
                  </button>
                  <span className="mx-0.5 h-6 w-px bg-gray-200 dark:bg-[#3a3d41]" />
                  <button
                    type="button"
                    aria-label={copy.undoDrawing}
                    title={copy.undoDrawing}
                    onClick={() => setUndoDrawingRequest((value) => value + 1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-gray-200 text-gray-600 transition hover:text-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-400 dark:border-[#3a3d41] dark:text-gray-200"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={copy.clearDrawing}
                    title={copy.clearDrawing}
                    onClick={() => setIsClearDrawingConfirmOpen(true)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-gray-200 text-gray-600 transition hover:border-red-300 hover:text-red-500 focus:outline-none focus:ring-2 focus:ring-red-400 dark:border-[#3a3d41] dark:text-gray-200"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ) : null}
            </div>

            {isClearDrawingConfirmOpen ? (
              <ModalDialog
                label={copy.clearDrawing}
                role="alertdialog"
                descriptionId="clear-drawing-dialog-description"
                onDismiss={() => setIsClearDrawingConfirmOpen(false)}
                dismissOnBackdrop
                className="max-w-sm"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-500 dark:bg-red-500/10 dark:text-red-400">
                    <Trash2 className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2
                      id="clear-drawing-dialog-title"
                      className="font-black text-gray-900 dark:text-white"
                    >
                      {copy.clearDrawing}
                    </h2>
                    <p
                      id="clear-drawing-dialog-description"
                      className="mt-1.5 text-sm leading-6 text-gray-600 dark:text-gray-300"
                    >
                      {copy.clearDrawingConfirm}
                    </p>
                  </div>
                </div>
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    autoFocus
                    onClick={() => setIsClearDrawingConfirmOpen(false)}
                    className="h-9 rounded-md border border-gray-200 px-4 text-sm font-bold text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-orange-400 dark:border-[#3a3d41] dark:text-gray-200 dark:hover:bg-[#2a2d31]"
                  >
                    {copy.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setClearDrawingRequest((value) => value + 1);
                      setIsClearDrawingConfirmOpen(false);
                    }}
                    className="h-9 rounded-md bg-red-500 px-4 text-sm font-black text-white hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-offset-2 dark:focus:ring-offset-[#1f2124]"
                  >
                    {copy.clearDrawing}
                  </button>
                </div>
              </ModalDialog>
            ) : null}

            <div className="absolute bottom-3 left-3 right-3 grid gap-2 rounded-md border border-gray-200 bg-white/90 p-3 text-xs shadow-lg backdrop-blur dark:border-[#3a3d41] dark:bg-[#1f2124]/90 sm:left-auto sm:right-3 sm:w-80">
              <div className="flex items-center justify-between gap-3">
                <span className="font-black text-gray-800 dark:text-white">
                  {selectedFloor
                    ? localizedName(
                        selectedFloor as unknown as Record<string, unknown>,
                        locale,
                      )
                    : copy.floor}
                </span>
                <span className="font-mono text-orange-500">
                  X {mousePosition?.lng.toFixed(2) ?? "0.00"} / Z{" "}
                  {mousePosition?.lat.toFixed(2) ?? "0.00"}
                </span>
              </div>
            </div>
          </section>

          <div
            className={cn(
              "contents md:flex md:min-h-0 md:shrink-0 md:flex-col md:border-l md:border-gray-200 md:bg-white md:transition-[width] md:duration-200 dark:md:border-[#3a3d41] dark:md:bg-[#1f2124] xl:w-auto xl:flex-row xl:border-l-0 xl:bg-transparent dark:xl:bg-transparent",
              panel
                ? "md:w-72 lg:w-80"
                : isRightPanelOpen
                  ? "md:w-52 lg:w-60"
                  : "md:w-11",
            )}
          >
            {panel ? (
              <DetailPanel
                completedQuestIds={completedQuestIds}
                copy={copy}
                currentMapId={currentMapId}
                floors={sortedFloors}
                focusEventObjective={focusEventObjective}
                focusQuestObjective={focusQuestObjective}
                focusStoryObjective={focusStoryObjective}
                focusStoryRequirement={focusStoryRequirement}
                loadingQuestNormalizedName={loadingQuestNormalizedName}
                locale={locale}
                normalizedName={normalizedName}
                onClose={closeDetailPanel}
                onOpenQuest={openQuestDetail}
                onSelectFloor={selectFloor}
                onToggleQuest={toggleQuestCompletionState}
                panel={panel}
                savingQuestId={savingQuestId}
                selectedFloorId={selectedFloor?.id ?? ""}
              />
            ) : null}

            <aside
              className={cn(
                "fixed inset-y-0 right-0 z-[800] w-[min(20rem,calc(100vw-3rem))] shrink-0 flex-col bg-white shadow-2xl dark:bg-[#1f2124] md:static md:z-auto md:order-1 md:flex md:min-h-0 md:w-full md:shadow-none xl:order-2 xl:border-l xl:border-gray-200 dark:xl:border-[#3a3d41]",
                mobileSidebar === "right" ? "flex" : "hidden",
                panel
                  ? isRightPanelOpen
                    ? "md:h-[38%] xl:h-auto"
                    : "md:h-11 xl:h-auto"
                  : "md:flex-1 xl:flex-none",
                isRightPanelOpen ? "xl:w-72" : "xl:w-11",
              )}
            >
              <div
                className={cn(
                  "flex h-11 shrink-0 items-center border-b border-gray-200 px-1.5 dark:border-[#3a3d41]",
                  isRightPanelOpen ? "justify-between" : "justify-center",
                )}
              >
                <button
                  type="button"
                  aria-expanded={isRightPanelOpen}
                  aria-label={
                    isRightPanelOpen
                      ? copy.collapseQuestPanel
                      : copy.expandQuestPanel
                  }
                  title={
                    isRightPanelOpen
                      ? copy.collapseQuestPanel
                      : copy.expandQuestPanel
                  }
                  onClick={() => {
                    if (mobileSidebar === "right") {
                      setMobileSidebar(null);
                      return;
                    }
                    setIsRightPanelOpen((value) => !value);
                  }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-gray-500 transition hover:bg-gray-100 hover:text-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-400 dark:text-gray-300 dark:hover:bg-[#2a2d31] dark:hover:text-orange-400"
                >
                  {isRightPanelOpen ? (
                    <PanelRightClose className="h-4 w-4" />
                  ) : (
                    <PanelRightOpen className="h-4 w-4" />
                  )}
                </button>
                {isRightPanelOpen || mobileSidebar === "right" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setExpandedRightSections(
                        areAllRightSectionsOpen
                          ? new Set()
                          : new Set(RIGHT_SECTION_IDS),
                      );
                    }}
                    className="mr-1 inline-flex h-7 items-center rounded px-2 text-xs font-bold text-orange-500 transition hover:bg-gray-100 hover:text-orange-600 dark:text-orange-400 dark:hover:bg-[#2a2d31] dark:hover:text-orange-300"
                  >
                    {areAllRightSectionsOpen
                      ? copy.collapseAllCategories
                      : copy.expandAllCategories}
                  </button>
                ) : null}
              </div>

              <div
                className={cn(
                  "min-h-0 flex-1 overflow-y-auto",
                  !isRightPanelOpen && mobileSidebar !== "right" && "hidden",
                )}
              >
                <RightSection
                  allLabel={copy.allOnOff}
                  completedQuestIds={completedQuestIds}
                  enabledIds={enabledQuestIds}
                  emptyLabel={copy.noItems}
                  items={questEntries}
                  isOpen={expandedRightSections.has("quest")}
                  kind="quest"
                  onOpen={(entry) => {
                    void openQuestSummaryPanel(entry);
                  }}
                  onToggle={(id) => toggleSet(setEnabledQuestIds, id)}
                  onToggleAll={() =>
                    toggleAll(
                      setEnabledQuestIds,
                      questEntries.map((entry) => entry.id),
                    )
                  }
                  onToggleComplete={toggleQuestCompletionState}
                  onToggleOpen={() => toggleRightSection("quest")}
                  onSearchQueryChange={setQuestFilterQuery}
                  searchQuery={questFilterQuery}
                  selectedId={panel?.type === "quest" ? panel.id : null}
                  title={copy.quests}
                  locale={locale}
                />
                <RightSection
                  allLabel={copy.allOnOff}
                  completedQuestIds={completedQuestIds}
                  enabledIds={enabledStoryIds}
                  emptyLabel={copy.noItems}
                  items={storyEntries}
                  isOpen={expandedRightSections.has("story")}
                  kind="story"
                  onOpen={(entry) => {
                    void openStorySummaryPanel(entry);
                  }}
                  onToggle={(id) => toggleSet(setEnabledStoryIds, id)}
                  onToggleAll={() =>
                    toggleAll(
                      setEnabledStoryIds,
                      storyEntries.map((entry) => entry.id),
                    )
                  }
                  onToggleOpen={() => toggleRightSection("story")}
                  onSearchQueryChange={setStoryFilterQuery}
                  searchQuery={storyFilterQuery}
                  selectedId={panel?.type === "story" ? panel.id : null}
                  title={copy.stories}
                  locale={locale}
                />
                <RightSection
                  allLabel={copy.allOnOff}
                  completedQuestIds={completedQuestIds}
                  enabledIds={enabledEventIds}
                  emptyLabel={copy.noItems}
                  items={eventEntries}
                  isOpen={expandedRightSections.has("event")}
                  kind="event"
                  onOpen={(entry) => {
                    void openEventSummaryPanel(entry);
                  }}
                  onToggle={(id) => toggleSet(setEnabledEventIds, id)}
                  onToggleAll={() =>
                    toggleAll(
                      setEnabledEventIds,
                      eventEntries.map((entry) => entry.id),
                    )
                  }
                  onToggleOpen={() => toggleRightSection("event")}
                  onSearchQueryChange={setEventFilterQuery}
                  searchQuery={eventFilterQuery}
                  selectedId={panel?.type === "event" ? panel.id : null}
                  title={copy.events}
                  locale={locale}
                />
              </div>
            </aside>
          </div>
        </div>
      </div>
      <LiveMapLocationGuide
        copy={copy}
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
      />
      <LiveMapImagePopup
        image={imagePopup}
        onClose={() => setImagePopup(null)}
        onNavigate={navigateImagePopup}
      />
    </main>
  );
}
