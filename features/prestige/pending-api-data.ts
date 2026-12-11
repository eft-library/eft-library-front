// PVE IDs verified against V3 until the API exposes game_mode.
export const pveLevelIds = new Set([
  "6aad4b9ebe4ab598ffc34517",
  "6aad4b9ef51244f6fc01b426",
  "6aad4b9e585f726d1e35dd9f",
  "6aad4b9e8f51b29d5e0bb0b2",
  "6aad4b9e93a8eebfd000adc4",
  "6aad4b9efb9a702182dc9dcb",
]);

// Keep the existing display until V3 provides achievement names.
export const achievementNames = [
  "Prestigious",
  "More Prestigious",
  "Keeping Up the Pace",
  "Higher and Higher",
  "Five Plus",
  "No Limit to Perfection",
] as const;
