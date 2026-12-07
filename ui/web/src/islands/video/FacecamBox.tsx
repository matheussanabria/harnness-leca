// The rectangle of the facecam over the picture (EP-37.06): drag to move, drag the corner handle to resize, arrow keys
// move by 1% and Shift+arrows resize. Shown only while the small facecam window is on.
import { type KeyboardEvent, type PointerEvent, useRef } from "react";
import type { Clip, Facecam } from "../../features/video/clips-model.ts";
import { facecamOf, MIN_SIDE, patchFacecam } from "../../features/video/layout.ts";
import type { ClipOps } from "./useClipOps.ts";

type Drag = { mode: "move" | "size"; x: number; y: number; from: Facecam; width: number; height: number };

export function FacecamBox({ clip, ops }: { clip: Clip; ops: ClipOps }) {
  const drag = useRef<Drag | null>(null);
  const cam = facecamOf(clip);
  if (!cam) return null;

  const apply = (change: Partial<Facecam>) => {
    const patch = patchFacecam(clip, change);
    if (patch) ops.patch(clip.id, patch);
  };
  const down = (mode: Drag["mode"]) => (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.closest(".vc-player")?.getBoundingClientRect();
    if (!box) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { mode, x: e.clientX, y: e.clientY, from: cam, width: box.width, height: box.height };
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.x) / d.width;
    const dy = (e.clientY - d.y) / d.height;
    if (d.mode === "move") apply({ x: d.from.x + dx, y: d.from.y + dy });
    else
      apply({
        w: Math.max(MIN_SIDE, Math.min(1 - d.from.x, d.from.w + dx)),
        h: Math.max(MIN_SIDE, Math.min(1 - d.from.y, d.from.h + dy)),
      });
  };
  const key = (e: KeyboardEvent<HTMLElement>) => {
    const dx = e.key === "ArrowLeft" ? -0.01 : e.key === "ArrowRight" ? 0.01 : 0;
    const dy = e.key === "ArrowUp" ? -0.01 : e.key === "ArrowDown" ? 0.01 : 0;
    if (!dx && !dy) return;
    e.preventDefault();
    if (e.shiftKey) apply({ w: cam.w + dx, h: cam.h + dy });
    else apply({ x: cam.x + dx, y: cam.y + dy });
  };
  const end = () => {
    drag.current = null;
  };
  return (
    <div
      className="vce-cam"
      style={{ left: `${cam.x * 100}%`, top: `${cam.y * 100}%`, width: `${cam.w * 100}%`, height: `${cam.h * 100}%` }}
      role="slider"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(cam.x * 100)}
      aria-valuetext={`posição ${Math.round(cam.x * 100)}% da esquerda e ${Math.round(cam.y * 100)}% do alto, tamanho ${Math.round(cam.w * 100)}% por ${Math.round(cam.h * 100)}%`}
      tabIndex={0}
      aria-label="Retângulo da facecam: arraste para mover, use as setas (Shift muda o tamanho)"
      onPointerDown={down("move")}
      onPointerMove={move}
      onPointerUp={end}
      onKeyDown={key}
    >
      <span>facecam</span>
      <i
        className="vce-cam-handle"
        aria-hidden="true"
        onPointerDown={down("size")}
        onPointerMove={move}
        onPointerUp={end}
      />
    </div>
  );
}
