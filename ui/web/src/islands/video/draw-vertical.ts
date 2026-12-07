// Draws one frame of the vertical, as the render composes it, from the editor video onto a canvas (EP-37.09): the game
// at the chosen width, a blurred enlarged copy of it in the bars, and the facecam window with its shape and border.
import type { Facecam } from "../../features/video/clips-model.ts";
import { coverRect, facecamRects, gameRects } from "../../features/video/compose-preview.ts";

export interface Composition {
  view: number;
  /** Horizontal position of the visible part, 0 to 1. */
  position: number;
  cam: Facecam | null;
}

export function drawVertical(ctx: CanvasRenderingContext2D, v: HTMLVideoElement, comp: Composition): void {
  if (!v.videoWidth) return;
  const out = { w: ctx.canvas.width, h: ctx.canvas.height };
  const source = { w: v.videoWidth, h: v.videoHeight };
  const { from, to } = gameRects(comp.view, comp.position, source, out);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, out.w, out.h);
  if (to.h < out.h - 1 || to.w < out.w - 1) {
    const back = coverRect(from, out);
    const blur = Math.round(out.w / 22);
    ctx.filter = `blur(${blur}px)`;
    // Drawn past the edges so the blur does not fade to black at the border.
    ctx.drawImage(v, back.x, back.y, back.w, back.h, -blur * 2, -blur * 2, out.w + blur * 4, out.h + blur * 4);
    ctx.filter = "none";
  }
  ctx.drawImage(v, from.x, from.y, from.w, from.h, to.x, to.y, to.w, to.h);
  if (!comp.cam) return;
  const c = facecamRects(comp.cam, source, out);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(c.to.x, c.to.y, c.to.w, c.to.h, c.radius);
  ctx.clip();
  ctx.drawImage(v, c.from.x, c.from.y, c.from.w, c.from.h, c.to.x, c.to.y, c.to.w, c.to.h);
  ctx.restore();
  if (c.border <= 0) return;
  const half = c.border / 2;
  ctx.beginPath();
  ctx.roundRect(c.to.x + half, c.to.y + half, c.to.w - c.border, c.to.h - c.border, Math.max(0, c.radius - half));
  ctx.lineWidth = c.border;
  ctx.strokeStyle = comp.cam.borderColor ?? "#ffffff";
  ctx.stroke();
}
