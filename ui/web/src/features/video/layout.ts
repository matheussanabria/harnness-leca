// Layout of the vertical video and its small facecam window (EP-37.06): pure rules over the `layout` and `facecam` of
// the vertical destinations. Same limits as ui/server/services/video-facecam.service.js.
import type { Clip, Facecam } from "./clips-model.ts";
import type { DestinationPatch } from "./destinations.ts";
import { destinationsOf, FRAME_SHARE, patchFrom } from "./destinations.ts";
import { TARGETS } from "./model.ts";

export type Layout = "frame" | "fit";
/** Visible width limits (EP-37.07); same as ui/server/services/video-view.service.js. */
export const MIN_VIEW = 0.32;
export const MAX_VIEW = 1;
export const MIN_SIDE = 0.05;
export const MIN_SIZE = 0.15;
export const MAX_SIZE = 0.4;
export const MAX_BORDER = 8;
/** The facecam usually sits in the middle of the screen, on the right: the rectangle starts there. */
export const DEFAULT_FACECAM: Facecam = {
  x: 0.78,
  y: 0.35,
  w: 0.2,
  h: 0.3,
  corner: "tr",
  size: 0.28,
  shape: "rounded",
  borderWidth: 3,
  borderColor: "#ffffff",
};
export const CORNERS = [
  { id: "tr", label: "Superior direito" },
  { id: "tl", label: "Superior esquerdo" },
  { id: "br", label: "Inferior direito" },
  { id: "bl", label: "Inferior esquerdo" },
] as const;
export const SHAPES = [
  { id: "rect", label: "Retângulo", icon: "fa-regular fa-square" },
  { id: "rounded", label: "Cantos arredondados", icon: "fa-regular fa-square-full" },
  { id: "circle", label: "Círculo", icon: "fa-regular fa-circle" },
] as const;

const isHorizontal = (id: string): boolean => TARGETS.find((t) => t.id === id)?.horizontal ?? false;
const round3 = (n: number): number => Math.round(n * 1000) / 1000;
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** True when the clip has a vertical destination, which is where layout and facecam apply. */
export const hasVertical = (clip: Clip): boolean => destinationsOf(clip).some((d) => !isHorizontal(d.target));

export function layoutOf(clip: Clip): Layout {
  return destinationsOf(clip).find((d) => !isHorizontal(d.target) && d.layout)?.layout ?? "frame";
}

/** Share of the picture width that shows: `view`, 1 for `fit`, or the full 9:16 frame. */
export function viewOf(clip: Clip): number {
  const d = destinationsOf(clip).find((x) => !isHorizontal(x.target) && (x.view !== undefined || x.layout));
  if (d?.view !== undefined) return d.view;
  return d?.layout === "fit" ? MAX_VIEW : FRAME_SHARE;
}

export function facecamOf(clip: Clip): Facecam | null {
  return destinationsOf(clip).find((d) => !isHorizontal(d.target) && d.facecam)?.facecam ?? null;
}

/** Writes `change` on every vertical destination; a horizontal one never carries layout or facecam. */
function onVertical(
  clip: Clip,
  change: (d: ReturnType<typeof destinationsOf>[number]) => ReturnType<typeof destinationsOf>[number],
) {
  return patchFrom(destinationsOf(clip).map((d) => (isHorizontal(d.target) ? d : change(d))));
}

/** Chooses the layout. `fit` drops the crop and its keys (they only apply to `frame`); `frame` is the default and is not stored. */
export function setLayout(clip: Clip, layout: Layout): DestinationPatch {
  return onVertical(clip, (d) => {
    const { layout: _l, view: _v, ...rest } = d;
    if (layout === "frame") return rest;
    const { cropX: _x, cropKeys: _k, ...noCrop } = rest;
    return { ...noCrop, layout };
  });
}

/**
 * Sets the visible width (EP-37.07), kept from 0.32 to 1. The minimum is the plain frame (nothing stored); 1 shows the
 * whole picture, so the crop and its keys go; in between the position and the keys stay.
 */
export function setView(clip: Clip, view: number): DestinationPatch {
  const v = round3(clamp(view, MIN_VIEW, MAX_VIEW));
  return onVertical(clip, (d) => {
    const { layout: _l, view: _v, ...rest } = d;
    if (v <= MIN_VIEW) return rest;
    if (v >= MAX_VIEW) {
      const { cropX: _x, cropKeys: _k, ...noCrop } = rest;
      return { ...noCrop, view: MAX_VIEW };
    }
    return { ...rest, view: v };
  });
}

/** Turns the small facecam window on (rectangle in the middle, on the right) or off. */
export function setFacecamOn(clip: Clip, on: boolean): DestinationPatch {
  return onVertical(clip, (d) => {
    const { facecam: _f, ...rest } = d;
    return on ? { ...rest, facecam: { ...DEFAULT_FACECAM } } : rest;
  });
}

/** Changes some fields of the facecam, kept inside the limits of the contract. Null when it is off. */
export function patchFacecam(clip: Clip, change: Partial<Facecam>): DestinationPatch | null {
  const now = facecamOf(clip);
  if (!now) return null;
  const next: Facecam = { ...now, ...change };
  const w = clamp(next.w, MIN_SIDE, 1);
  const h = clamp(next.h, MIN_SIDE, 1);
  const fixed: Facecam = {
    ...next,
    w: round3(w),
    h: round3(h),
    x: round3(clamp(next.x, 0, 1 - w)),
    y: round3(clamp(next.y, 0, 1 - h)),
    size: round3(clamp(next.size ?? DEFAULT_FACECAM.size ?? 0.28, MIN_SIZE, MAX_SIZE)),
    borderWidth: Math.round(clamp(next.borderWidth ?? 3, 0, MAX_BORDER)),
  };
  return onVertical(clip, (d) => ({ ...d, facecam: fixed }));
}
