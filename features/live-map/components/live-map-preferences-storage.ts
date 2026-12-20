const LIVE_MAP_PREFERENCES_STORAGE_KEY = "eft-library-live-map-preferences-v1";
const LIVE_MAP_MARKER_DETAILS_STORAGE_KEY =
  "eft-library-live-map-marker-details-v1";

export interface LiveMapPreferences {
  areStaticLabelsVisible: boolean;
  isAutoPanLocked: boolean;
  autoDetectMap: boolean;
  isEyeComfortMode: boolean;
  keepScreenAwake: boolean;
  isMarkerSimplified: boolean;
  openQuestDetailsOnMarkerClick: boolean;
  isRightPanelOpen: boolean;
  mapRotations: Record<string, number>;
  isBtrVisible: boolean;
  floorSeparationIntensity: "low" | "medium" | "high";
}

export function readLiveMapPreferences(): LiveMapPreferences | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const rawValue = window.localStorage.getItem(LIVE_MAP_PREFERENCES_STORAGE_KEY);

    if (!rawValue) {
      return null;
    }

    const parsedValue: unknown = JSON.parse(rawValue);

    if (!parsedValue || typeof parsedValue !== "object") {
      return null;
    }

    const preferences = parsedValue as Partial<LiveMapPreferences>;

    if (
      typeof preferences.areStaticLabelsVisible !== "boolean" ||
      typeof preferences.isAutoPanLocked !== "boolean"
    ) {
      return null;
    }

    return {
      areStaticLabelsVisible: preferences.areStaticLabelsVisible,
      isAutoPanLocked: preferences.isAutoPanLocked,
      autoDetectMap: typeof preferences.autoDetectMap === "boolean" ? preferences.autoDetectMap : true,
      isEyeComfortMode:
        typeof preferences.isEyeComfortMode === "boolean"
          ? preferences.isEyeComfortMode
          : false,
      keepScreenAwake: preferences.keepScreenAwake === true,
      isMarkerSimplified:
        typeof preferences.isMarkerSimplified === "boolean"
          ? preferences.isMarkerSimplified
          : false,
      openQuestDetailsOnMarkerClick:
        typeof preferences.openQuestDetailsOnMarkerClick === "boolean"
          ? preferences.openQuestDetailsOnMarkerClick
          : true,
      isRightPanelOpen:
        typeof preferences.isRightPanelOpen === "boolean"
          ? preferences.isRightPanelOpen
          : true,
      mapRotations:
        preferences.mapRotations && typeof preferences.mapRotations === "object"
          ? Object.fromEntries(
              Object.entries(preferences.mapRotations).filter(
                ([, value]) => value === 0 || value === 90 || value === 180 || value === 270,
              ),
            )
          : {},
      isBtrVisible:
        typeof preferences.isBtrVisible === "boolean"
          ? preferences.isBtrVisible
          : true,
      floorSeparationIntensity:
        preferences.floorSeparationIntensity === "low" ||
        preferences.floorSeparationIntensity === "medium" ||
        preferences.floorSeparationIntensity === "high"
          ? preferences.floorSeparationIntensity
          : "medium",
    };
  } catch {
    return null;
  }
}

export function writeLiveMapPreferences(preferences: LiveMapPreferences) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(
      LIVE_MAP_PREFERENCES_STORAGE_KEY,
      JSON.stringify(preferences),
    );
  } catch {
    // Ignore storage failures so live map controls remain usable.
  }
}

export function readLiveMapMarkerDetailsPreference(): boolean | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const rawValue = window.localStorage.getItem(
      LIVE_MAP_MARKER_DETAILS_STORAGE_KEY,
    );

    if (rawValue === "true") {
      return true;
    }

    if (rawValue === "false") {
      return false;
    }

    return null;
  } catch {
    return null;
  }
}

export function writeLiveMapMarkerDetailsPreference(value: boolean) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(
      LIVE_MAP_MARKER_DETAILS_STORAGE_KEY,
      String(value),
    );
  } catch {
    // Ignore storage failures so live map controls remain usable.
  }
}
