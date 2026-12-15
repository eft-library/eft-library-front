export function replaceQueryParams(
  values: Record<string, string | null>,
  { clearHash = false }: { clearHash?: boolean } = {},
) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(values)) {
    if (value === null || value === "") url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  if (clearHash) url.hash = "";
  if (url.href !== window.location.href) window.history.replaceState(null, "", url);
}
