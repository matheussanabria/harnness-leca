// @ts-check
"use strict";
/**
 * Scene recipes (motion design 3.2 and 3.3): the hold of a scene (camera drift, punch zoom, parallax of the background
 * art, scrolling grid) and the transitions between scenes (cut, flash-cut, scroll, whip-pan, punch-zoom). The duration
 * of a transition counts inside the new scene (contracts section 3). Pure and deterministic.
 */
const { EASE } = require("./timeline");

/** @typedef {import("./entry").Track} Track */

const TRANSITIONS = Object.freeze(["cut", "whip-pan", "scroll", "punch-zoom", "flash-cut"]);
/** How long the previous scene stays visible after the new one starts, per transition (ms). */
const OVERLAP = Object.freeze({ cut: 0, "flash-cut": 0, scroll: 450, "whip-pan": 300, "punch-zoom": 260 });
const SETTLE = Object.freeze({ cut: 0, "flash-cut": 800, scroll: 0, "whip-pan": 0, "punch-zoom": 0 });
const PUNCH = { up: 0.07, keep: 0.03, rise: 210, fall: 490 };

/** @param {number} x @param {number} y @param {number} s @returns {string} the one transform shape every scene root uses */
const pose = (x, y, s) => `translate(${Math.round(x)}px, ${Math.round(y)}px) scale(${+s.toFixed(3)})`;
const blur = (/** @type {number} */ r) => `blur(${r}px)`;

/**
 * Keys of a scene root: visibility, the entry of its own transition_in and the exit asked by the next scene.
 * @param {{ target: string, start: number, end: number, first: boolean, transitionIn: string, nextTransition: string | null, width: number, exit?: string }} o
 *   exit "fade-out" fades the scene out in 160 ms before a cut instead of cutting on the frame
 * @returns {Track}
 */
function rootTrack(o) {
  /** @type {Track["keys"]} */
  const keys = [];
  const s = o.start;
  if (!o.first) {
    if (o.transitionIn === "scroll") keys.push({ t: s - 1, props: { opacity: 0, "clip-path": "inset(100% 0% 0% 0%)" } }, { t: s, props: { opacity: 1 }, ease: "step-end" }, { t: s + 450, props: { "clip-path": "inset(0% 0% 0% 0%)" }, ease: EASE.out });
    else if (o.transitionIn === "whip-pan") keys.push({ t: s - 1, props: { opacity: 0, transform: pose(o.width, 0, 1), filter: blur(28) } }, { t: s, props: { opacity: 1 }, ease: "step-end" }, { t: s + 400, props: { transform: pose(0, 0, 1), filter: blur(0) }, ease: EASE.out });
    else if (o.transitionIn === "punch-zoom") keys.push({ t: s - 1, props: { opacity: 0, transform: pose(0, 0, 0.72), filter: blur(20) } }, { t: s + 400, props: { opacity: 1, transform: pose(0, 0, 1), filter: blur(0) }, ease: EASE.out });
    else keys.push({ t: s - 1, props: { opacity: 0 } }, { t: s, props: { opacity: 1 }, ease: "step-end" });
  }
  const e = o.end;
  const next = o.nextTransition;
  if (next === "scroll") keys.push({ t: e, props: { opacity: 1, transform: pose(0, 0, 1) } }, { t: e + 450, props: { transform: pose(0, -260, 1) }, ease: EASE.out }, { t: e + 451, props: { opacity: 0 }, ease: "step-end" });
  else if (next === "whip-pan") keys.push({ t: e, props: { opacity: 1, transform: pose(0, 0, 1), filter: blur(0) } }, { t: e + 300, props: { transform: pose(-o.width, 0, 1), filter: blur(28) }, ease: EASE.in }, { t: e + 301, props: { opacity: 0 }, ease: "step-end" });
  else if (next === "punch-zoom") keys.push({ t: e, props: { opacity: 1, transform: pose(0, 0, 1), filter: blur(0) } }, { t: e + 260, props: { opacity: 0, transform: pose(0, 0, 1.7), filter: blur(24) }, ease: EASE.in });
  else if (next && o.exit === "fade-out") keys.push({ t: e - 160, props: { opacity: 1 } }, { t: e, props: { opacity: 0 }, ease: EASE.in });
  else if (next) keys.push({ t: e - 1, props: { opacity: 1 } }, { t: e, props: { opacity: 0 }, ease: "step-end" });
  return { target: o.target, keys };
}

/** flash-cut: the accent covers the cut and fades out inside the new scene. @param {string} target @param {number} start @returns {Track} */
function flashTrack(target, start) {
  return { target, keys: [
    { t: start - 1, props: { opacity: 0 } },
    { t: start, props: { opacity: 1 }, ease: "step-end" },
    { t: start + 70, props: { opacity: 1 } },
    { t: start + 300, props: { opacity: 0 }, ease: EASE.out },
  ] };
}

/**
 * camera-drift (and punch-zoom beats): the scene wrapper scales slowly for the whole scene; each punch is a quick
 * zoom on the overshoot curve that settles a little above the drift. A flash-cut entry starts zoomed in and settles.
 * @param {string} target
 * @param {{ start: number, end: number, settleFrom?: number, punches?: number[], drift?: number, rise?: number }} o
 * @returns {Track}
 */
function cameraTrack(target, o) {
  const drift = o.drift === undefined ? 0.05 : o.drift;
  const rise = o.rise === undefined ? -24 : o.rise;
  const span = Math.max(1, o.end - o.start);
  const at = (/** @type {number} */ t) => 1 + drift * Math.max(0, Math.min(1, (t - o.start) / span));
  const lift = (/** @type {number} */ t) => rise * Math.max(0, Math.min(1, (t - o.start) / span));
  const cam = (/** @type {number} */ s, /** @type {number} */ y) => ({ transform: `translateY(${Math.round(y)}px) scale(${+s.toFixed(3)})` });
  /** @type {Track["keys"]} */
  const keys = [];
  if (o.settleFrom) keys.push({ t: o.start, props: cam(o.settleFrom, 40) }, { t: o.start + 800, props: cam(at(o.start + 800), lift(o.start + 800)), ease: EASE.out });
  else keys.push({ t: o.start, props: cam(1, 0) });
  let extra = 0;
  for (const p of (o.punches || []).filter((t) => t > o.start + 300 && t < o.end - PUNCH.rise - PUNCH.fall).sort((a, b) => a - b)) {
    keys.push({ t: p, props: cam(at(p) + extra, lift(p)), ease: "linear" });
    keys.push({ t: p + PUNCH.rise, props: cam(at(p + PUNCH.rise) + extra + PUNCH.up, lift(p + PUNCH.rise)), ease: EASE.pop });
    extra += PUNCH.keep;
    keys.push({ t: p + PUNCH.rise + PUNCH.fall, props: cam(at(p + PUNCH.rise + PUNCH.fall) + extra, lift(p + PUNCH.rise + PUNCH.fall)), ease: EASE.out });
  }
  keys.push({ t: o.end, props: cam(at(o.end) + extra, lift(o.end)), ease: "linear" });
  return { target, keys };
}

/** parallax-bg: a background shape drifts slowly over the scene. @param {string} target @param {number} t0 @param {number} t1 @param {number[]} move [dx, dy, scale] @returns {Track} */
function parallaxTrack(target, t0, t1, move) {
  return { target, keys: [
    { t: t0, props: { transform: "translate(0px, 0px) scale(1)" } },
    { t: t1, props: { transform: `translate(${move[0]}px, ${move[1]}px) scale(${move[2]})` }, ease: "linear" },
  ] };
}

/** grid-scroll: the background-position of a texture moves for the whole scene. @param {string} target @param {number} t0 @param {number} t1 @param {number} dy @returns {Track} */
function gridScrollTrack(target, t0, t1, dy) {
  return { target, keys: [
    { t: t0, props: { "background-position": "0px 0px" } },
    { t: t1, props: { "background-position": `0px ${Math.round(dy)}px` }, ease: "linear" },
  ] };
}

const HOLDS = Object.freeze(["camera-drift", "parallax-bg", "grid-scroll", "none"]);
const EXITS = Object.freeze(["auto", "none", "fade-out"]);

module.exports = { TRANSITIONS, OVERLAP, SETTLE, HOLDS, EXITS, rootTrack, flashTrack, cameraTrack, parallaxTrack, gridScrollTrack };
