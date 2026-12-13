export const modes = ["regular", "pve", "pvp-season"] as const;
export type Mode = (typeof modes)[number];
export const storageKey = "eft-achievement-progress-v1";

export interface Profile {
  name: string;
  side: string;
  prestige: number | null;
  at: number;
  done: Record<string, number>;
}

export interface Progress {
  active: Mode;
  profiles: Partial<Record<Mode, Profile>>;
  manual: Partial<Record<Mode, string[]>>;
}

export const initialProgress: Progress = { active: "regular", profiles: {}, manual: {} };

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function completionTimes(value: Record<string, unknown>, ids: Set<string>) {
  return Object.fromEntries(Object.entries(value).flatMap(([id, time]) =>
    ids.has(id) && typeof time === "number" && Number.isFinite(time) && time > 0 && time <= 8.64e12
      ? [[id, time]] : []));
}

export function parseProfile(input: unknown, ids: Set<string>) {
  if (!isRecord(input) || !isRecord(input.info) || typeof input.info.nickname !== "string" || !input.info.nickname.trim()) {
    return { error: "info" } as const;
  }
  if (!isRecord(input.achievements)) return { error: "achievements" } as const;
  const done = completionTimes(input.achievements, ids);
  const profile: Profile = {
    name: input.info.nickname.trim().slice(0, 32),
    side: typeof input.info.side === "string" ? input.info.side.slice(0, 12) : "",
    prestige: typeof input.info.prestigeLevel === "number" && Number.isInteger(input.info.prestigeLevel) && input.info.prestigeLevel >= 0 ? input.info.prestigeLevel : null,
    at: Date.now(),
    done,
  };
  return { profile, skipped: Object.keys(input.achievements).length - Object.keys(done).length } as const;
}

export function readProgress(input: unknown, ids: Set<string>): Progress {
  if (!isRecord(input)) return initialProgress;
  const active = modes.find((mode) => mode === input.active) ?? "regular";
  const profiles: Progress["profiles"] = {};
  const manual: Progress["manual"] = {};
  for (const mode of modes) {
    const profile = isRecord(input.profiles) ? input.profiles[mode] : null;
    if (isRecord(profile) && isRecord(profile.done) && typeof profile.name === "string" && typeof profile.at === "number" && profile.at > 0 && profile.at <= 8.64e15) {
      profiles[mode] = {
        name: profile.name.slice(0, 32),
        side: typeof profile.side === "string" ? profile.side.slice(0, 12) : "",
        prestige: typeof profile.prestige === "number" && Number.isFinite(profile.prestige) ? profile.prestige : null,
        at: profile.at,
        done: completionTimes(profile.done, ids),
      };
    }
    const checked = isRecord(input.manual) ? input.manual[mode] : null;
    if (Array.isArray(checked)) manual[mode] = [...new Set(checked.filter((id): id is string => typeof id === "string" && ids.has(id)))];
  }
  return { active, profiles, manual };
}
