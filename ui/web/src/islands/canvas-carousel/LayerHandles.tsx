// Selection frame and handles over the active slide (EP-26.16). The frame follows the selected layer; the grip moves
// it and the eight handles resize it, writing X, Y, L and A of the layer look through `onStyle`. A drag is one history
// step. Text stays directly editable because only the grip, not the frame, takes the pointer for moving.
import { type PointerEvent as ReactPointerEvent, useRef } from "react";
import { PART_INFO } from "../../features/carousel/slide-tree.ts";
import type { EstiloCamada, SlidePart } from "../../features/carousel/types.ts";

/** What a drag changes: position and size. */
export type DragPatch = Pick<EstiloCamada, "x" | "y" | "w" | "h">;

export interface LayerRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const;
const MIN = 8;
const PARTS = Object.keys(PART_INFO) as SlidePart[];

/** The layer a click landed on: an extra element, a part of the slide, or "" for the slide background. */
export function layerAt(target: HTMLElement | null): string {
  const el = target?.closest<HTMLElement>("[data-el]");
  if (el?.dataset.el) return `el:${el.dataset.el}`;
  for (const part of PARTS) if (target?.closest(PART_INFO[part].selector)) return part;
  return "";
}

interface Props {
  rect: LayerRect;
  scale: number;
  style: EstiloCamada;
  locked: boolean;
  onStyle: (patch: DragPatch) => void;
}

interface Start {
  px: number;
  py: number;
  x: number;
  y: number;
  w: number;
  h: number;
  mode: string;
}

export function LayerHandles({ rect, scale, style, locked, onStyle }: Props) {
  const start = useRef<Start | null>(null);
  const begin = (mode: string) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = {
      px: e.clientX,
      py: e.clientY,
      x: style.x ?? 0,
      y: style.y ?? 0,
      w: rect.width / scale,
      h: rect.height / scale,
      mode,
    };
  };
  const drag = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const s = start.current;
    if (!s) return;
    const dx = (e.clientX - s.px) / scale;
    const dy = (e.clientY - s.py) / scale;
    if (s.mode === "move") return onStyle({ x: Math.round(s.x + dx), y: Math.round(s.y + dy) });
    const patch: DragPatch = {};
    if (s.mode.includes("e")) patch.w = Math.max(MIN, Math.round(s.w + dx));
    if (s.mode.includes("w")) {
      patch.w = Math.max(MIN, Math.round(s.w - dx));
      patch.x = Math.round(s.x + (s.w - patch.w));
    }
    if (s.mode.includes("s")) patch.h = Math.max(MIN, Math.round(s.h + dy));
    if (s.mode.includes("n")) {
      patch.h = Math.max(MIN, Math.round(s.h - dy));
      patch.y = Math.round(s.y + (s.h - patch.h));
    }
    onStyle(patch);
  };
  const end = () => {
    start.current = null;
  };
  const box = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  return (
    <div className={`lh${locked ? " is-locked" : ""}`} style={box} data-layer-frame>
      {locked
        ? null
        : [
            <button
              key="move"
              type="button"
              className="lh__grip"
              aria-label="Mover a camada (arraste)"
              title="Arraste para mover"
              onPointerDown={begin("move")}
              onPointerMove={drag}
              onPointerUp={end}
              onPointerCancel={end}
            >
              <i className="fa-solid fa-up-down-left-right" aria-hidden="true" />
            </button>,
            ...HANDLES.map((h) => (
              <button
                key={h}
                type="button"
                className="lh__h"
                data-h={h}
                aria-label={`Redimensionar (${h})`}
                onPointerDown={begin(h)}
                onPointerMove={drag}
                onPointerUp={end}
                onPointerCancel={end}
              />
            )),
          ]}
    </div>
  );
}
