import type { DrawingStroke } from "@/types/api/live-map-drawing";

export function drawStrokes(
  context: CanvasRenderingContext2D,
  strokes: DrawingStroke[],
  project: (point: DrawingStroke["points"][number]) => { x: number; y: number },
  zoom: number,
) {
  context.save();
  context.lineCap = "round";
  context.lineJoin = "round";
  for (const stroke of strokes) {
    if (!stroke.points.length) continue;
    const first = project(stroke.points[0]);
    context.globalCompositeOperation = stroke.erase ? "destination-out" : "source-over";
    context.lineWidth = Math.max(1, Math.min(48, stroke.width * 2 ** (zoom - stroke.zoom)));
    context.strokeStyle = stroke.color;
    context.beginPath();
    context.moveTo(first.x, first.y);
    if (stroke.points.length === 1) {
      context.lineTo(first.x + 0.5, first.y + 0.5);
    } else {
      for (let index = 1; index < stroke.points.length; index++) {
        const point = project(stroke.points[index]);
        context.lineTo(point.x, point.y);
      }
    }
    context.stroke();
  }
  context.restore();
}
