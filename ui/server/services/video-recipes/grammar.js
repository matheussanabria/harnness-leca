// @ts-check
"use strict";
/**
 * Motion grammar of video-scenes@2 (EP-30.17, motion design 3.3), imposed by the compiler, not chosen by the agent:
 *   1. one primary movement per scene: only the focal block gets the primary recipe; a secondary that uses a scale
 *      recipe gets half its amplitude;
 *   2. entries in reading order, each one after the previous has settled (90 to 600 ms apart), the whole entry phase
 *      squeezed into the first 45% of the scene; a block with props.after waits for a moment of an earlier block;
 *   3. a scene under 2 s has no secondary motion (secondaries are simply there);
 *   4. hold: the camera drifts and the background art moves for the whole scene; the focal block gets one emphasis
 *      on the impact of the scene (a counter landing, a click) or after the last beat;
 *   5. exit: the transition of the next scene is the exit; a cut omits it.
 * Pure functions over numbers (ms relative to the scene start).
 */

/** Time before the first entry, by the transition that opens the scene. */
const LEAD = Object.freeze({ first: 120, cut: 120, "flash-cut": 100, scroll: 250, "whip-pan": 250, "punch-zoom": 150 });
const MIN_GAP = 90;
const MAX_GAP = 600;
const ENTRY_SHARE = 0.45;
const SHORT_SCENE_MS = 2000;
const SECONDARY_AMP = 0.5;
const MOMENTS = Object.freeze(["count", "fill", "impact"]);

/**
 * Entry times of the blocks of a scene.
 * @param {{ dur: number, lead: number, items: { settle: number, after?: string }[] }} o
 * @returns {number[]} entry start per block (ms from the scene start); blocks with `after` get NaN, resolved later
 */
function planEntries(o) {
  const free = o.items.map((it, k) => ({ k, gap: Math.max(MIN_GAP, Math.min(MAX_GAP, it.settle)) })).filter((x) => !o.items[x.k].after);
  const spread = free.slice(0, -1).reduce((n, x) => n + x.gap, 0);
  const room = Math.max(0, o.dur * ENTRY_SHARE - o.lead);
  const factor = spread > room && spread > 0 ? room / spread : 1;
  const at = new Array(o.items.length).fill(NaN);
  let t = o.lead;
  for (const x of free) {
    at[x.k] = Math.round(t);
    t += Math.max(MIN_GAP, x.gap * factor);
  }
  return at;
}

/**
 * Entry of a block that waits for a moment: 200 ms after the moment ends, never before the previous block's entry
 * plus the minimum gap, and never in the last 500 ms of the scene.
 * @param {{ at: number, dur: number } | undefined} moment @param {number} previous @param {number} dur @returns {number}
 */
function afterMoment(moment, previous, dur) {
  const base = moment ? moment.at + moment.dur + 200 : previous + MIN_GAP;
  return Math.round(Math.min(dur - 500, Math.max(previous + MIN_GAP, base)));
}

/**
 * When the focal block gets its emphasis: the first impact after its entry settled, else 300 ms before the last
 * beat ends, kept between the end of its entry and 650 ms before the scene ends.
 * @param {{ focalEntry: number, impacts: number[], lastBeat: number, dur: number }} o @returns {number}
 */
function emphasisTime(o) {
  const earliest = o.focalEntry + 500;
  const latest = o.dur - 650;
  const impact = o.impacts.filter((t) => t >= earliest).sort((a, b) => a - b)[0];
  const t = impact !== undefined ? impact : Math.max(earliest, o.lastBeat - 300);
  return Math.round(Math.max(earliest, Math.min(latest, t)));
}

/** @param {import("./entry").Track[]} tracks @returns {number} the latest key time */
const lastKey = (tracks) => tracks.reduce((m, tr) => Math.max(m, ...tr.keys.map((k) => k.t)), 0);

module.exports = { LEAD, MIN_GAP, MAX_GAP, ENTRY_SHARE, SHORT_SCENE_MS, SECONDARY_AMP, MOMENTS, planEntries, afterMoment, emphasisTime, lastKey };
