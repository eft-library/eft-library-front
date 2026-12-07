// Shared by the sidebar and map markers so both use the approved artwork.
export const terminalMarkerColors: Record<string, string> = {
  power_panel: "#e2e8f0",
  toolset_spawn: "#e879f9",
  safe: "#d6a36b",
  hidden_stash: "#cbd5a1",
};

const markerBodies: Record<string, (color: string) => string> = {
  power_panel: (color) => `<rect x="4.6" y="2.8" width="14.8" height="18.4" rx="1.8" stroke="${color}" stroke-width="2.2" />
    <path d="m13 6.2-3.9 6h3.2l-.8 5.6 4.1-6.3h-3.2z" fill="${color}" />`,
  toolset_spawn: (color) => `<path d="M3.2 10.2h17.6v8.9a1.7 1.7 0 0 1-1.7 1.7H4.9a1.7 1.7 0 0 1-1.7-1.7z" stroke="${color}" stroke-width="2.1" stroke-linejoin="round" />
    <path d="M3.2 10.2 5 6.6h14l1.8 3.6" stroke="${color}" stroke-width="2.1" stroke-linejoin="round" />
    <path d="M9.2 6.6V4.7c0-.6.4-1 1-1h3.6c.6 0 1 .4 1 1v1.9" stroke="${color}" stroke-width="2" stroke-linecap="round" />
    <rect x="10.3" y="12.4" width="3.4" height="2.8" rx=".6" fill="${color}" />`,
  safe: (color) => `<path d="M3.5 7.1h12.6v13.4H3.5z" stroke="${color}" stroke-width="2" stroke-linejoin="round" />
    <path d="M3.5 7.1l3.6-3.6h13.4L16.1 7.1M20.5 3.5v13.4l-4.4 3.6" stroke="${color}" stroke-width="2" stroke-linejoin="round" />
    <circle cx="9.3" cy="13.8" r="3" stroke="${color}" stroke-width="1.8" />
    <circle cx="9.3" cy="13.8" r="1" fill="${color}" />
    <path d="M13.7 11.7v4.2" stroke="${color}" stroke-width="1.9" stroke-linecap="round" />`,
  hidden_stash: (color) => `<path d="M2.8 12.25c1.5-1 3-1 4.6 0s3 1 4.6 0 3.1-1 4.6 0 3 1 4.6 0" stroke="${color}" stroke-width="1.8" stroke-linecap="round" />
    <path d="M5.4 15.45h13.6v3.7a1.6 1.6 0 0 1-1.6 1.6H7a1.6 1.6 0 0 1-1.6-1.6z" stroke="${color}" stroke-width="2.1" stroke-linejoin="round" />
    <path d="M10.2 15.45v2.4h4v-2.4" stroke="${color}" stroke-width="1.6" stroke-linejoin="round" />
    <path d="M12.2 3.25v5.4M9.8 6.45 12.2 8.85l2.4-2.4" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" />`,
};

export function getTerminalMarkerSvg(category: string, size: number): string | undefined {
  if (!Object.hasOwn(markerBodies, category)) return undefined;
  const body = markerBodies[category](terminalMarkerColors[category]);
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true" shape-rendering="geometricPrecision">${body}</svg>`;
}
