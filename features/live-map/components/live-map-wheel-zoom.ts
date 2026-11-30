import { DomEvent, type LatLng, type Map as LeafletMap, type Point } from "leaflet";

// Leaflet 1.9 uses these methods for frame-by-frame camera updates in flyTo.
type AnimatedLeafletMap = LeafletMap & {
  _moveStart(zoomChanged: boolean): LeafletMap;
  _move(center: LatLng, zoom: number): LeafletMap;
  _moveEnd(zoomChanged: boolean): LeafletMap;
};

export function attachLiveMapWheelZoom(map: LeafletMap, onInterrupted: () => void) {
  const camera = map as AnimatedLeafletMap;
  const container = map.getContainer();
  const snap = map.options.zoomSnap ?? 0.125;
  const sensitivity = map.options.wheelPxPerZoomLevel ?? 48;
  let frame = 0;
  let lastFrameTime = 0;
  let targetZoom = map.getZoom();
  let pendingDelta = 0;
  let pointer: Point | undefined;
  let anchor: { pixel: Point; location: LatLng } | undefined;
  let active = false;
  let starting = false;

  function cancel() {
    if (starting) return;
    window.cancelAnimationFrame(frame);
    frame = 0;
    pendingDelta = 0;
    pointer = undefined;
    anchor = undefined;
    active = false;
    lastFrameTime = 0;
  }

  function interrupt() {
    if (starting) return;
    if (active) onInterrupted();
    cancel();
  }

  function render(timestamp: number) {
    frame = 0;
    const currentZoom = map.getZoom();
    if (pointer && !anchor?.pixel.equals(pointer)) {
      anchor = { pixel: pointer, location: map.containerPointToLatLng(pointer) };
    }

    if (pendingDelta) {
      const delta = pendingDelta;
      pendingDelta = 0;
      const distance = 4 * Math.log2(2 / (1 + Math.exp(-Math.abs(delta) / (4 * sensitivity))));
      const step = snap ? Math.ceil(distance / snap) * snap : distance;
      const requestedZoom = (active ? targetZoom : currentZoom) + Math.sign(delta) * step;
      targetZoom = Math.min(map.getMaxZoom(), Math.max(map.getMinZoom(), requestedZoom));
    }

    if (!anchor || (!active && targetZoom === currentZoom)) return;
    if (!active) {
      starting = true;
      camera._moveStart(true);
      starting = false;
      active = true;
    }

    const elapsed = lastFrameTime ? Math.min(32, timestamp - lastFrameTime) : 16;
    lastFrameTime = timestamp;
    const remaining = targetZoom - currentZoom;
    const finished = Math.abs(remaining) < 0.005;
    const zoom = finished ? targetZoom : currentZoom + remaining * (1 - Math.exp(-elapsed / 46));
    const offset = anchor.pixel.subtract(map.getSize().divideBy(2));
    const center = map.unproject(map.project(anchor.location, zoom).subtract(offset), zoom);
    camera._move(center, zoom);

    if (finished) {
      cancel();
      camera._moveEnd(true);
    } else {
      frame = window.requestAnimationFrame(render);
    }
  }

  function onWheel(event: WheelEvent) {
    if (event.altKey) return;
    event.preventDefault();
    const delta = DomEvent.getWheelDelta(event);
    if (!delta) return;
    pendingDelta += delta;
    pointer = map.mouseEventToContainerPoint(event);
    if (!frame) frame = window.requestAnimationFrame(render);
  }

  container.addEventListener("wheel", onWheel, { passive: false });
  map.on("movestart zoomstart dragstart", interrupt);

  return () => {
    cancel();
    container.removeEventListener("wheel", onWheel);
    map.off("movestart zoomstart dragstart", interrupt);
  };
}
