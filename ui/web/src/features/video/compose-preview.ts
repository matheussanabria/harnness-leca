// Geometry of the live preview of the vertical (EP-37.07): where the picture and the facecam window land in a W x H
// canvas, with the same rules as the render (ui/server/services/video-compose-plan.service.js and video-facecam.service.js).
import type { Facecam } from "./clips-model.ts";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Source rectangle (in source pixels) and destination rectangle (in canvas pixels) of the game. */
export function gameRects(
  view: number,
  position: number,
  source: { w: number; h: number },
  out: { w: number; h: number },
): { from: Rect; to: Rect } {
  const sw = Math.min(source.w, Math.max(2, view * source.w));
  const from: Rect = { x: (source.w - sw) * Math.min(1, Math.max(0, position)), y: 0, w: sw, h: source.h };
  const scale = Math.min(out.w / from.w, out.h / from.h);
  const w = from.w * scale;
  const h = from.h * scale;
  return { from, to: { x: (out.w - w) / 2, y: (out.h - h) / 2, w, h } };
}

/** The middle of `from` with the proportion of the canvas: what an enlarged copy that covers the canvas shows. */
export function coverRect(from: Rect, out: { w: number; h: number }): Rect {
  const wide = from.w / from.h > out.w / out.h;
  const w = wide ? (from.h * out.w) / out.h : from.w;
  const h = wide ? from.h : (from.w * out.h) / out.w;
  return { x: from.x + (from.w - w) / 2, y: from.y + (from.h - h) / 2, w, h };
}

/** Where the facecam is cut from (source pixels), where it goes, its corner radius and border, in a canvas of width `out.w`. */
export function facecamRects(
  cam: Facecam,
  source: { w: number; h: number },
  out: { w: number; h: number },
): { from: Rect; to: Rect; radius: number; border: number } {
  const shape = cam.shape ?? "rounded";
  const sw = cam.w * source.w;
  const sh = cam.h * source.h;
  const side = Math.min(sw, sh);
  const circle = shape === "circle";
  const from: Rect = circle
    ? { x: cam.x * source.w + (sw - side) / 2, y: cam.y * source.h + (sh - side) / 2, w: side, h: side }
    : { x: cam.x * source.w, y: cam.y * source.h, w: sw, h: sh };
  const w = (cam.size ?? 0.28) * out.w;
  const h = (w * from.h) / from.w;
  const margin = (24 / 1080) * out.w;
  const corner = cam.corner ?? "tr";
  const x = corner.endsWith("r") ? out.w - w - margin : margin;
  const y = corner.startsWith("t") ? margin : out.h - h - margin;
  const radius = shape === "rect" ? 0 : circle ? w / 2 : 0.12 * w;
  return { from, to: { x, y, w, h }, radius, border: ((cam.borderWidth ?? 3) / 1080) * out.w };
}
