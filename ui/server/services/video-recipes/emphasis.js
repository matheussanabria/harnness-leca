// @ts-check
"use strict";
/**
 * Emphasis recipes (motion design 3.2): what happens to an element already on screen, on the beat that matters.
 * Pure functions (targets, ctx, params) -> motion@1 tracks; ctx.t is the absolute start in ms.
 */
const { EASE, ty } = require("./timeline");
const { num } = require("./entry");

/** @typedef {import("./entry").Track} Track */
/** @typedef {import("./entry").Ctx} Ctx */
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

/** @param {unknown} v @param {string} dflt @returns {string} a hex colour (recipes never take free CSS) */
const hex = (v, dflt) => (typeof v === "string" && HEX_RE.test(v) ? v : dflt);
/** @param {string} h @param {number} a @returns {string} rgba() of a hex colour */
const rgba = (h, a) => `rgba(${[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(",")},${a})`;

/** scale-emphasis: 1 -> peak -> 1 on the word that matters. @param {string[]} targets @param {Ctx} ctx @param {any} [p] @returns {Track[]} */
function scaleEmphasis(targets, ctx, p = {}) {
  const peak = num(p.peak, 1.02, 1.2, 1.1);
  const dur = num(p.dur, 240, 700, 420);
  return targets.map((target) => ({ target, keys: [
    { t: ctx.t, props: { transform: ty(0, 1) } },
    { t: ctx.t + dur * 0.45, props: { transform: ty(0, peak) }, ease: EASE.out },
    { t: ctx.t + dur, props: { transform: ty(0, 1) }, ease: EASE.out },
  ] }));
}

/** color-highlight: the key word takes the accent colour. @param {string[]} targets @param {Ctx} ctx @param {any} [p] @returns {Track[]} */
function colorHighlight(targets, ctx, p = {}) {
  const dur = num(p.dur, 120, 600, 260);
  return targets.map((target) => ({ target, keys: [
    { t: ctx.t, props: { color: hex(p.from, "#FFFFFF") } },
    { t: ctx.t + dur, props: { color: hex(p.to, "#000000") }, ease: EASE.out },
  ] }));
}

/** glow: a soft text-shadow in the accent colour grows behind the text. @param {string[]} targets @param {Ctx} ctx @param {any} [p] @returns {Track[]} */
function glow(targets, ctx, p = {}) {
  const c = hex(p.color, "#FFFFFF");
  const dur = num(p.dur, 200, 1200, 600);
  return targets.map((target) => ({ target, keys: [
    { t: ctx.t, props: { "text-shadow": `0px 0px 0px ${rgba(c, 0)}` } },
    { t: ctx.t + dur, props: { "text-shadow": `0px 0px 56px ${rgba(c, 0.9)}` }, ease: EASE.out },
  ] }));
}

/**
 * glow-pulse: a drop-shadow halo on a shape (a field or a card) that rises and breathes until `until`.
 * drop-shadow, not text-shadow: a glow on text inside an overflow-hidden box would be clipped.
 * @param {string[]} targets @param {Ctx & { until: number }} ctx @param {any} [p] @returns {Track[]}
 */
function glowPulse(targets, ctx, p = {}) {
  const c = hex(p.color, "#FFFFFF");
  const period = num(p.period, 500, 1500, 750);
  const halo = (/** @type {number} */ r, /** @type {number} */ a) => ({ filter: `drop-shadow(0px 0px ${r}px ${rgba(c, a)})` });
  return targets.map((target) => {
    const keys = [{ t: ctx.t, props: halo(0, 0) }, { t: ctx.t + 500, props: halo(44, 0.75), ease: EASE.out }];
    let low = true;
    for (let t = ctx.t + 500 + period; t <= ctx.until; t += period, low = !low) keys.push({ t, props: low ? halo(18, 0.35) : halo(44, 0.75), ease: EASE.out });
    return { target, keys };
  });
}

/** blink: a caret switches on and off with hard steps until `until`. @param {string[]} targets @param {Ctx & { until: number }} ctx @param {any} [p] @returns {Track[]} */
function blink(targets, ctx, p = {}) {
  const period = num(p.period, 300, 900, 450);
  return targets.map((target) => {
    const keys = [];
    let on = 1;
    for (let t = ctx.t; t <= ctx.until && keys.length < 40; t += period, on = 1 - on) keys.push({ t, props: { opacity: on }, ease: "step-end" });
    return { target, keys };
  });
}

const EMPHASIS = Object.freeze({
  "scale-emphasis": { fn: scaleEmphasis },
  "color-highlight": { fn: colorHighlight },
  glow: { fn: glow },
  "glow-pulse": { fn: glowPulse },
  blink: { fn: blink },
});

module.exports = { EMPHASIS, scaleEmphasis, colorHighlight, glow, glowPulse, blink, rgba, hex };
