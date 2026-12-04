export function isLiveMapPath(pathname: string) {
  return pathname === "/live-map" || pathname.startsWith("/live-map/");
}
