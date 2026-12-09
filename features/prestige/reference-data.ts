// PVE IDs verified against V3 until the API exposes game_mode.
export const pveLevelIds = new Set([
  "6aad4b9ebe4ab598ffc34517",
  "6aad4b9ef51244f6fc01b426",
  "6aad4b9e585f726d1e35dd9f",
  "6aad4b9e8f51b29d5e0bb0b2",
  "6aad4b9e93a8eebfd000adc4",
  "6aad4b9efb9a702182dc9dcb",
]);

// Supplement incomplete V3 data with the approved prestige v2 mockup values.
export const prestigeReference = [
  { achievement: "Prestigious", story: [], coins: 50 },
  { achievement: "More Prestigious", story: ["Tour"], coins: 50 },
  { achievement: "Keeping Up the Pace", story: ["Tour", "Falling Skies"], coins: 100 },
  { achievement: "Higher and Higher", story: ["Tour"], ticket: true, coins: 100 },
  { achievement: "Five Plus", story: ["Tour", "They Are Already Here"], ticket: true, coins: 100 },
  { achievement: "No Limit to Perfection", story: ["The Ticket"], coins: 200 },
] as const;

export const tarCoinImage = "https://assets.tarkov.dev/69dd0de23dfe95d9e70b5ebb-512.webp";
