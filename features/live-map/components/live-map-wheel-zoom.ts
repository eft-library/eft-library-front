import { DomEvent, type LatLng, type Map as LeafletMap, type Point } from "leaflet";

// Leaflet 1.9 uses these methods for frame-by-frame camera updates in flyTo.
type AnimatedLeafletMap = LeafletMap & {
  _moveStart(zoomChanged: boolean): LeafletMap;
  _move(center: LatLng, zoom: number): LeafletMap;
  _moveEnd(zoomChanged: boolean): LeafletMap;
};

const WHEEL_ZOOM_PER_PIXEL = 1 / 200;
const WHEEL_ZOOM_SNAP = 0.0625;
const MAX_ZOOM_STEP_PER_FRAME = 1;

export function attachLiveMapWheelZoom(map: LeafletMap, onInterrupted: () => void) {
  const camera = map as AnimatedLeafletMap;
  const container = map.getContainer();
  let frame = 0;
  let lastFrameTime = 0;
  let targetZoom = map.getZoom();
  let wantedZoom: number | undefined;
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
    wantedZoom = undefined;
    cancel();
  }

  function render(timestamp: number) {
    frame = 0;
    const currentZoom = map.getZoom();
    if (pointer && !anchor?.pixel.equals(pointer)) {
      anchor = { pixel: pointer, location: map.containerPointToLatLng(pointer) };
    }

    if (pendingDelta) {
      const step = Math.max(-MAX_ZOOM_STEP_PER_FRAME, Math.min(MAX_ZOOM_STEP_PER_FRAME, pendingDelta * WHEEL_ZOOM_PER_PIXEL));
      pendingDelta = 0;
      const min = map.getMinZoom();
      const max = map.getMaxZoom();
      wantedZoom = Math.max(min, Math.min(max, (wantedZoom ?? currentZoom) + step));
      const snappedZoom = Math.round(wantedZoom / WHEEL_ZOOM_SNAP) * WHEEL_ZOOM_SNAP;
      targetZoom = Math.max(min, Math.min(max, snappedZoom));
    }

    if (!anchor || (!active && targetZoom === currentZoom)) {
      cancel();
      return;
    }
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
