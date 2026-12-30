import type { Locale } from "@/i18n/config";
import type { HideoutCopy } from "./copy";
import type { HideoutBonusModel, HideoutStation } from "./types";

export const intlLocale: Record<Locale, string> = { ko: "ko-KR", en: "en-US", ja: "ja-JP" };

const units = [86_400, 3_600, 60, 1];

/** 초 → "2일 6시간". 가장 큰 단위와 바로 아래 단위까지만 */
export function formatDuration(seconds: number, t: HideoutCopy) {
  const total = Math.round(seconds);
  if (total < 1) return t.instant;
  const labels = [t.duration.day, t.duration.hour, t.duration.minute, t.duration.second];
  const space = t.duration.hour === "h" ? " " : "";
  const largest = units.findIndex((unit) => total >= unit);
  return units
    .map((unit, index) => ({ index, value: Math.floor((index ? total % units[index - 1] : total) / unit) }))
    .filter(({ index, value }) => value > 0 && index <= largest + 1)
    .map(({ index, value }) => `${value}${space}${labels[index]}`)
    .join(" ");
}

function signed(value: number, digits = 0) {
  const rounded = Number(value.toFixed(digits));
  return `${rounded > 0 ? "+" : rounded < 0 ? "−" : ""}${Math.abs(rounded).toLocaleString("en-US")}`;
}

// 회복량은 비율로 오므로 게임에 나오는 시간당 값으로 바꿈 (위키 Hideout 문서와 같음)
const hourlyRegeneration: Record<string, { label: "energy" | "health" | "hydration"; base: number }> = {
  EnergyRegeneration: { label: "energy", base: 60 },
  HealthRegeneration: { label: "health", base: 456.6 },
  HydrationRegeneration: { label: "hydration", base: 60 },
};

const percentLabels: Record<string, "fuel" | "experience" | "debuff" | "scav" | "quest" | "insurance" | "fee"> = {
  FuelConsumption: "fuel",
  ExperienceRate: "experience",
  DebuffEndDelay: "debuff",
  ScavCooldownTimer: "scav",
  QuestMoneyReward: "quest",
  InsuranceReturnTime: "insurance",
  RagfairCommission: "fee",
};

function describe({ type, value, skill }: HideoutBonusModel, slug: string, t: HideoutCopy): [label: string, value: string] | null {
  const regeneration = hourlyRegeneration[type];
  if (regeneration) return [t.bonus[regeneration.label], t.bonus.perHour(signed(value * regeneration.base, 1))];
  const percent = percentLabels[type];
  if (percent) return [t.bonus[percent], `${signed(value * 100)}%`];

  switch (type) {
    case "SkillGroupLevelingBoost": return [t.bonus.skill(t.skills[skill ?? ""] ?? skill ?? ""), value ? `${signed(value * 100)}%` : t.bonus.trophies];
    case "AdditionalSlots": return [t.slots[slug] ?? t.slotsDefault, signed(value)];
    case "MaximumEnergyReserve": return [t.bonus.maxEnergy, signed(value)];
    // 수리 비용은 양수로 오지만 줄어드는 값
    case "RepairArmorBonus": return [t.bonus.repairArmor, `${signed(-value * 100)}%`];
    case "RepairWeaponBonus": return [t.bonus.repairWeapon, `${signed(-value * 100)}%`];
    case "StashSize": return [t.bonus.stash, `10×${value / 10}`];
    case "UnlockArmorRepair": return [t.bonus.unlockArmorRepair, t.bonus.unlocked];
    case "UnlockWeaponRepair": return [t.bonus.unlockWeaponRepair, t.bonus.unlocked];
    case "UnlockWeaponModification": return [t.bonus.unlockModification, t.bonus.unlocked];
    default: return null;
  }
}

/** 한 레벨의 효과. 앞 레벨에도 같은 효과가 있으면 합계도 함께 */
export function getLevelEffects(station: HideoutStation, level: number, t: HideoutCopy) {
  const entry = station.levels.find((item) => item.level === level);
  return (entry?.bonuses ?? []).flatMap((bonus) => {
    const text = describe(bonus, station.slug, t);
    if (!text) return [];
    const earlier = station.levels
      .filter((item) => item.level < level)
      .flatMap(({ bonuses }) => bonuses)
      .filter(({ type, skill }) => type === bonus.type && skill === bonus.skill);
    const isAdditive = bonus.type !== "StashSize" && bonus.value !== 0 && earlier.length > 0;
    const total = isAdditive
      ? describe({ ...bonus, value: earlier.reduce((sum, { value }) => sum + value, bonus.value) }, station.slug, t)?.[1]
      : undefined;
    return [{ label: text[0], value: text[1], total }];
  });
}
