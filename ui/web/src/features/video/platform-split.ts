// What each destination of a clip will generate (EP-35.07). Same rule as ui/server/services/video-platform-split.service.js:
// a vertical destination takes the fewest parts that fit its limit, up to 6; a horizontal one is never split.
import type { Clip } from "./clips-model.ts";
import { destinationsOf } from "./destinations.ts";
import { TARGETS } from "./model.ts";

export const MAX_PARTS = 6;

export interface Output {
  target: string;
  label: string;
  /** Videos this destination generates: 1 when the clip fits, else the number of parts. */
  parts: number;
  maxSeconds: number;
  /** Parts that did not fit in the 6 allowed. */
  leftOut: number;
}

export function outputsOf(clip: Clip): Output[] {
  const seconds = (clip.endMs - clip.startMs) / 1000;
  return destinationsOf(clip).flatMap((d) => {
    const t = TARGETS.find((x) => x.id === d.target);
    if (!t) return [];
    const needed = t.horizontal || seconds <= t.maxSeconds ? 1 : Math.ceil(seconds / t.maxSeconds);
    return [
      {
        target: t.id,
        label: t.short,
        parts: Math.min(needed, MAX_PARTS),
        maxSeconds: t.maxSeconds,
        leftOut: Math.max(0, needed - MAX_PARTS),
      },
    ];
  });
}

/** True when the card should show the outputs: more than one destination, or one that splits. */
export const showsOutputs = (outputs: Output[]): boolean => outputs.length > 1 || outputs.some((o) => o.parts > 1);

export function lengthLabel(seconds: number): string {
  return seconds >= 180 && seconds % 60 === 0 ? `${seconds / 60} min` : `${seconds} s`;
}
