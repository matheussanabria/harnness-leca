// @ts-check
"use strict";
/**
 * One sound cue of a scene as the mix plan needs it. Reads both shapes: video-scenes@1 `{ t, cue }` and video-scenes@2
 * `{ at, name }` (EP-30.17). A v2 `at` is ms from the scene start or an anchor: `focal-in` and `secondary-in:<n>` follow
 * when the blocks of the scene enter (`entries`, from the compiler); `word:<i>` needs word times, which are not wired yet.
 */

/**
 * @param {any} raw the cue as stored
 * @param {{ focal: number, secondary: number[] } | undefined} entries when the blocks of its scene enter, ms from the scene start
 * @returns {{ name: string, t: number, warning?: string }} `warning` is set (and `name` empty) when the time cannot be placed
 */
function cueOf(raw, entries) {
  const name = String((raw && (raw.cue ?? raw.name)) ?? "");
  const at = raw && (raw.t ?? raw.at);
  if (typeof at === "number" && Number.isFinite(at) && at >= 0) return { name, t: at };
  const secondary = typeof at === "string" ? /^secondary-in:(\d+)$/.exec(at) : null;
  if (at === "focal-in" && entries) return { name, t: entries.focal };
  if (secondary && entries && entries.secondary[Number(secondary[1])] !== undefined) return { name, t: entries.secondary[Number(secondary[1])] };
  return { name: "", t: 0, warning: `the time "${String(at)}" of the sound effect "${name}" cannot be placed` };
}

module.exports = { cueOf };
