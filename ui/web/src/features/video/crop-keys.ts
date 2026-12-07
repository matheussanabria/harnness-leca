// Frame position keys over a clip (EP-37.05): pure rules over the `cropKeys` of the vertical destinations. A key says
// that from `atMs` (counted from the start of the clip) the 9:16 frame sits at `x` (0 left, 1 right), reached in a
// straight line over 400 ms. Same curve as ui/server/services/video-crop-keys.service.js.
import type { Clip } from "./clips-model.ts";
import { cropOf, type DestinationPatch, destinationsOf, patchFrom } from "./destinations.ts";
import { TARGETS } from "./model.ts";

export interface CropKey {
  atMs: number;
  x: number;
}

export const MAX_KEYS = 8;
export const RAMP_MS = 400;
/** Where the frame goes for each position button; "Direita" is where the streamer's facecam usually sits. */
export const POSITIONS = [
  { id: "left", label: "Esquerda", x: 0 },
  { id: "centre", label: "Centro", x: 0.5 },
  { id: "right", label: "Direita", x: 1 },
] as const;

const isHorizontal = (id: string): boolean => TARGETS.find((t) => t.id === id)?.horizontal ?? false;
const round = (x: number): number => Math.round(Math.min(1, Math.max(0, x)) * 1000) / 1000;

/** The keys of the clip (the first vertical destination's; every vertical destination carries the same list). */
export function keysOf(clip: Clip): CropKey[] {
  return destinationsOf(clip).find((d) => !isHorizontal(d.target) && d.cropKeys)?.cropKeys ?? [];
}

/** Frame position at `tMs` of the clip: the curve of the render. */
export function positionAt(base: number, keys: readonly CropKey[], tMs: number): number {
  let before = base;
  let pos = base;
  for (const k of keys) {
    pos += (k.x - before) * Math.min(1, Math.max(0, (tMs - k.atMs) / RAMP_MS));
    before = k.x;
  }
  return pos;
}

/** Frame position at the player time (source time) `timeMs`. */
export function framePositionAt(clip: Clip, timeMs: number): number {
  return positionAt(cropOf(clip), keysOf(clip), timeMs - clip.startMs);
}

/** Writes the list on every vertical destination; an empty list removes the field. */
function withKeys(clip: Clip, keys: CropKey[]): DestinationPatch {
  return patchFrom(
    destinationsOf(clip).map((d) => {
      if (isHorizontal(d.target)) return d;
      const { cropKeys: _old, ...rest } = d;
      return keys.length ? { ...rest, cropKeys: keys } : rest;
    }),
  );
}

/**
 * Moves the key at `fromMs` to `toMs` (EP-37.08), kept from 0 to the end of the clip and in time order. Null when nothing
 * changes: the key does not exist, it stays where it is, or another key already sits at that time.
 */
export function moveKey(clip: Clip, fromMs: number, toMs: number): DestinationPatch | null {
  const keys = keysOf(clip);
  const at = Math.round(Math.min(Math.max(0, toMs), Math.max(0, clip.endMs - clip.startMs - 1)));
  if (at === fromMs || !keys.some((k) => k.atMs === fromMs) || keys.some((k) => k.atMs === at)) return null;
  return withKeys(
    clip,
    keys.map((k) => (k.atMs === fromMs ? { ...k, atMs: at } : k)).sort((a, b) => a.atMs - b.atMs),
  );
}

/** Adds a key at `atMs` (a key already at that time is moved). Null at 8 keys. */
export function addKey(clip: Clip, atMs: number, x: number): DestinationPatch | null {
  const t = Math.max(0, Math.round(atMs));
  const keys = keysOf(clip);
  const same = keys.some((k) => k.atMs === t);
  if (!same && keys.length >= MAX_KEYS) return null;
  const next = [...keys.filter((k) => k.atMs !== t), { atMs: t, x: round(x) }].sort((a, b) => a.atMs - b.atMs);
  return withKeys(clip, next);
}

export function setKeyX(clip: Clip, atMs: number, x: number): DestinationPatch {
  return withKeys(
    clip,
    keysOf(clip).map((k) => (k.atMs === atMs ? { ...k, x: round(x) } : k)),
  );
}

export function removeKey(clip: Clip, atMs: number): DestinationPatch {
  return withKeys(
    clip,
    keysOf(clip).filter((k) => k.atMs !== atMs),
  );
}

/** Dragging the frame at `atMs`: moves the key in force there, or the starting position when none is. */
export function movePositionAt(clip: Clip, atMs: number, x: number): DestinationPatch {
  const keys = keysOf(clip);
  const inForce = [...keys].reverse().find((k) => k.atMs <= atMs);
  if (inForce) return setKeyX(clip, inForce.atMs, x);
  return patchFrom(destinationsOf(clip).map((d) => (isHorizontal(d.target) ? d : { ...d, cropX: round(x) })));
}

/** Keys that fall past the end of a shortened clip are dropped before saving, so the server never refuses the list. */
export function fitCropKeys(items: Clip[]): Clip[] {
  return items.map((c) => {
    if (!c.destinations?.some((d) => d.cropKeys?.length)) return c;
    const length = c.endMs - c.startMs;
    const destinations = c.destinations.map((d) => {
      if (!d.cropKeys) return d;
      const { cropKeys, ...rest } = d;
      const kept = cropKeys.filter((k) => k.atMs < length);
      return kept.length ? { ...rest, cropKeys: kept } : rest;
    });
    return { ...c, destinations };
  });
}

/** The text of a key time, e.g. "1:30" (clip time). */
export function keyTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
