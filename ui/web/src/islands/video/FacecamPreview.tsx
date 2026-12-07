// The facecam window as it will look inside the vertical frame (EP-37.06): a live copy of the marked rectangle drawn from
// the editor video, in the corner, with the size, shape and border of the contract. It is drawn from the video element
// of the same player (a canvas), so it follows playing and seeking. Pure preview: it takes no pointer events.
import { useEffect, useRef } from "react";
import type { Facecam } from "../../features/video/clips-model.ts";

/** Same constants as the render (ui/server/services/video-facecam.service.js): margin of 24 px over a 1080 px width. */
const MARGIN = 24 / 1080;
const ROUND = 0.12;

export function FacecamPreview({ cam, timeMs }: { cam: Facecam; timeMs: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shape = cam.shape ?? "rounded";
  const size = cam.size ?? 0.28;
  const corner = cam.corner ?? "tr";
  const ratio = shape === "circle" ? 1 : (cam.w * 16) / (cam.h * 9);

  // Redraws on every player time change (timeMs), which is the point.
  useEffect(() => {
    const c = canvas.current;
    const v = c?.closest(".vc-player")?.querySelector("video");
    if (!c || !v?.videoWidth) return;
    const sw = cam.w * v.videoWidth;
    const sh = cam.h * v.videoHeight;
    const side = Math.min(sw, sh);
    const [cw, ch] = shape === "circle" ? [side, side] : [sw, sh];
    const sx = cam.x * v.videoWidth + (shape === "circle" ? (sw - side) / 2 : 0);
    const sy = cam.y * v.videoHeight + (shape === "circle" ? (sh - side) / 2 : 0);
    c.width = Math.max(2, Math.round(cw));
    c.height = Math.max(2, Math.round(ch));
    c.getContext("2d")?.drawImage(v, sx, sy, cw, ch, 0, 0, c.width, c.height);
  }, [cam.x, cam.y, cam.w, cam.h, shape, timeMs]);

  const border = cam.borderWidth ?? 3;
  return (
    <div
      className="vce-camprev"
      aria-hidden="true"
      style={{
        width: `${size * 100}%`,
        aspectRatio: String(ratio),
        [corner.startsWith("t") ? "top" : "bottom"]: `${MARGIN * 100}%`,
        [corner.endsWith("r") ? "right" : "left"]: `${MARGIN * 100}%`,
        borderRadius: shape === "circle" ? "50%" : shape === "rect" ? 0 : `${ROUND * size * 100}cqw`,
        border: border > 0 ? `max(1px, ${(border / 1080) * 100}cqw) solid ${cam.borderColor ?? "#ffffff"}` : "none",
      }}
    >
      <canvas ref={canvas} />
    </div>
  );
}
