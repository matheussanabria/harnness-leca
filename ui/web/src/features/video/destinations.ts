// Destinations of a clip and the crop of the vertical ones (EP-37.03): pure rules over the `video-clips@1` fields.
import type { Clip, Destination } from "./clips-model.ts";
import { TARGETS } from "./model.ts";

export const MAX_DESTINATIONS = 4;
/** Width of a 9:16 frame over a 16:9 picture, as a share of the picture. */
export const FRAME_SHARE = 9 / 16 / (16 / 9);

/** What changes on a clip: `destinations` is undefined when the clip has a single destination and no crop. */
export interface DestinationPatch {
  target: string;
  destinations: Destination[] | undefined;
}

const isHorizontal = (id: string): boolean => TARGETS.find((t) => t.id === id)?.horizontal ?? false;

/** Every output of the clip; an old clip with no list has its one `target`. */
export function destinationsOf(clip: Clip): Destination[] {
  return clip.destinations?.length ? clip.destinations : [{ target: clip.target }];
}

export function patchFrom(list: Destination[]): DestinationPatch {
  const single =
    list.length === 1 &&
    list[0]?.cropX === undefined &&
    list[0]?.cropKeys === undefined &&
    list[0]?.layout === undefined &&
    list[0]?.view === undefined &&
    list[0]?.facecam === undefined;
  return { target: (list[0] as Destination).target, destinations: single ? undefined : list };
}

/** Where the 9:16 frame sits (0 left, 1 right): the first vertical destination's crop, centred when none was set. */
export function cropOf(clip: Clip): number {
  return destinationsOf(clip).find((d) => !isHorizontal(d.target) && d.cropX !== undefined)?.cropX ?? 0.5;
}

/** Marks or unmarks a destination. Null when the change is not allowed: the last one stays, and there are at most 4. */
export function toggleDestination(clip: Clip, id: string): DestinationPatch | null {
  const list = destinationsOf(clip);
  const at = list.findIndex((d) => d.target === id);
  if (at >= 0) return list.length === 1 ? null : patchFrom(list.filter((_, i) => i !== at));
  if (list.length >= MAX_DESTINATIONS) return null;
  const crop = list.some((d) => d.cropX !== undefined) ? cropOf(clip) : undefined;
  const model = list.find((d) => !isHorizontal(d.target));
  const { cropKeys, layout, view, facecam } = model ?? {};
  const next: Destination =
    isHorizontal(id) || (crop === undefined && !cropKeys && !layout && view === undefined && !facecam)
      ? { target: id }
      : {
          target: id,
          ...(crop === undefined ? {} : { cropX: crop }),
          ...(cropKeys ? { cropKeys } : {}),
          ...(layout ? { layout } : {}),
          ...(view === undefined ? {} : { view }),
          ...(facecam ? { facecam } : {}),
        };
  return patchFrom([...list, next]);
}

/** Makes `id` the main destination (the select of the closed card); the other destinations stay. */
export function setMainDestination(clip: Clip, id: string): DestinationPatch {
  const list = destinationsOf(clip);
  const found = list.find((d) => d.target === id) ?? { target: id };
  return patchFrom([found, ...list.slice(1).filter((d) => d.target !== id)].slice(0, MAX_DESTINATIONS));
}

/** Saves the crop (0 to 1) on every vertical destination; a horizontal one never carries it. */
export function setCrop(clip: Clip, x: number): DestinationPatch {
  const value = Math.round(Math.min(1, Math.max(0, x)) * 1000) / 1000;
  return patchFrom(destinationsOf(clip).map((d) => (isHorizontal(d.target) ? d : { ...d, cropX: value })));
}

/** One line per destination whose length is outside its suggested range. A warning, never a block. */
export function durationNotes(clip: Clip): string[] {
  const seconds = Math.round((clip.endMs - clip.startMs) / 1000);
  return destinationsOf(clip).flatMap((d) => {
    const t = TARGETS.find((x) => x.id === d.target);
    if (!t || (seconds >= t.minSeconds && seconds <= t.maxSeconds)) return [];
    return [
      seconds > t.maxSeconds
        ? `${t.short}: ${seconds} s, passa de ${t.maxSeconds} s.`
        : `${t.short}: ${seconds} s, abaixo de ${t.minSeconds} s.`,
    ];
  });
}
