// The frame of the destination over the video (EP-37.03): 9:16 draggable sideways for a vertical one, the whole
// picture for a horizontal one. The area outside the frame is darkened.
import { type KeyboardEvent, type PointerEvent, useRef } from "react";
import type { Clip } from "../../features/video/clips-model.ts";
import { framePositionAt, movePositionAt } from "../../features/video/crop-keys.ts";
import { facecamOf, viewOf } from "../../features/video/layout.ts";
import type { Kind } from "./DestinationPanel.tsx";
import { FacecamPreview } from "./FacecamPreview.tsx";
import type { ClipOps } from "./useClipOps.ts";

/** `timeMs` is the player time in the source: the frame follows the keys while the clip plays. */
export function CropFrame({
  clip,
  kind,
  ops,
  timeMs,
  solid = false,
}: {
  clip: Clip;
  kind: Kind;
  ops: ClipOps;
  timeMs: number;
  /** Hides what is outside the frame instead of darkening it (preview of the final vertical). */
  solid?: boolean;
}) {
  const drag = useRef<{ x: number; crop: number; width: number } | null>(null);
  const vertical = kind === "v";
  const share = viewOf(clip);
  const cam = facecamOf(clip);
  const crop = framePositionAt(clip, timeMs);
  const at = Math.max(0, timeMs - clip.startMs);
  const percent = Math.round(crop * 100);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.parentElement?.getBoundingClientRect();
    if (!vertical || !box) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, crop, width: box.width * (1 - share) };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d) ops.patch(clip.id, movePositionAt(clip, at, d.crop + (e.clientX - d.x) / d.width));
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowLeft" ? -0.05 : e.key === "ArrowRight" ? 0.05 : 0;
    if (!vertical || !step) return;
    e.preventDefault();
    ops.patch(clip.id, movePositionAt(clip, at, crop + step));
  };
  const style = vertical ? { left: `${crop * (1 - share) * 100}%`, width: `${share * 100}%` } : undefined;
  const label = vertical
    ? `9:16 · ${Math.round(share * 100)}% da largura · posição ${percent}%`
    : "16:9 · quadro inteiro";
  if (!vertical) {
    return (
      <div className="vce-crop vce-crop-full" aria-hidden="true">
        <span>{label}</span>
      </div>
    );
  }
  return (
    <div
      className={solid ? "vce-crop vce-crop-solid" : "vce-crop"}
      style={style}
      role="slider"
      tabIndex={0}
      aria-label="Enquadramento do vertical: arraste ou use as setas"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={() => {
        drag.current = null;
      }}
      onKeyDown={key}
    >
      <span>{label}</span>
      {cam && <FacecamPreview cam={cam} timeMs={timeMs} />}
    </div>
  );
}
