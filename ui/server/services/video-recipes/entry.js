// @ts-check
"use strict";
/**
 * Entry recipes (motion design 3.2): how an element arrives. Each one is a pure function
 * (targets, ctx, params) -> motion@1 tracks, where ctx.t is the absolute start in ms and ctx.amp the scale amplitude
 * the grammar gives (1 for the focal element, at most 0.5 for secondaries). Ported from the approved F3 prototype
 * (tools/video-spike/proto-f3-recipes.js).
 */
const { EASE, ty } = require("./timeline");

/** @typedef {{ target: string, keys: { t: number, props: Record<string, string | number>, ease?: string }[] }} Track */
/** @typedef {{ t: number, amp?: number }} Ctx */

/** @param {unknown} v @param {number} min @param {number} max @param {number} dflt */
const num = (v, min, max, dflt) => (typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : dflt);
/** @param {Ctx} ctx */
const amp = (ctx) => num(ctx.amp, 0, 1, 1);

/** fade-up: opacity 0 to 1 and a short rise. @param {string[]} targets @param {Ctx} ctx @param {any} [p] @returns {Track[]} */
function fadeUp(targets, ctx, p = {}) {
  const dist = num(p.distance, 0, 240, 48);
  const dur = num(p.dur, 200, 900, 450);
  return targets.map((target) => ({ target, keys: [
    { t: ctx.t, props: { opacity: 0, transform: ty(dist) } },
    { t: ctx.t + dur, props: { opacity: 1, transform: ty(0) }, ease: EASE.out },
  ] }));
}

/** pop-overshoot: scale from `from` to 1 on the overshoot curve. @param {string[]} targets @param {Ctx} ctx @param {any} [p] @returns {Track[]} */
function popOvershoot(targets, ctx, p = {}) {
  const from = 1 - (1 - num(p.from, 0.2, 0.95, 0.4)) * amp(ctx);
  const dur = num(p.dur, 300, 800, 520);
  const y = num(p.y, -120, 120, 0);
  return targets.map((target) => ({ target, keys: [
    { t: ctx.t, props: { opacity: 0, transform: ty(y, from) } },
    { t: ctx.t + dur, props: { opacity: 1, transform: ty(0, 1) }, ease: EASE.pop },
  ] }));
}

/** mask-up: each line rises inside a window that clips it (the window belongs to the block html). One track per line, 90 ms apart. @param {string[]} targets @param {Ctx} ctx @param {any} [p] @returns {Track[]} */
function maskUp(targets, ctx, p = {}) {
  const dur = num(p.dur, 300, 900, 620);
  const stagger = num(p.stagger, 60, 200, 90);
  return targets.map((target, i) => ({ target, keys: [
    { t: ctx.t + i * stagger, props: { transform: ty("115%") } },
    { t: ctx.t + i * stagger + dur, props: { transform: ty("0%") }, ease: EASE.out },
  ] }));
}

/** mask-side: like mask-up, from the left edge of the window. @param {string[]} targets @param {Ctx} ctx @param {any} [p] @returns {Track[]} */
function maskSide(targets, ctx, p = {}) {
  const dur = num(p.dur, 300, 900, 560);
  const stagger = num(p.stagger, 60, 200, 90);
  return targets.map((target, i) => ({ target, keys: [
    { t: ctx.t + i * stagger, props: { transform: "translateX(-105%)" } },
    { t: ctx.t + i * stagger + dur, props: { transform: "translateX(0%)" }, ease: EASE.out },
  ] }));
}

/** stagger-up: words rise one after another (90 ms apart, spread capped at 600 ms). @param {string[]} targets @param {Ctx} ctx @param {any} [p] @returns {Track[]} */
function staggerUp(targets, ctx, p = {}) {
  const step = Math.min(num(p.stagger, 60, 200, 90), 600 / Math.max(1, targets.length - 1));
  const dist = num(p.distance, 0, 200, 90);
  const dur = num(p.dur, 300, 800, 520);
  return targets.map((target, i) => ({ target, keys: [
    { t: ctx.t + i * step, props: { opacity: 0, transform: ty(dist, 0.92) } },
    { t: ctx.t + i * step + dur, props: { opacity: 1, transform: ty(0, 1) }, ease: EASE.out },
  ] }));
}

/** tracking-in: letter-spacing closes while the text appears. @param {string[]} targets @param {Ctx} ctx @param {any} [p] @returns {Track[]} */
function trackingIn(targets, ctx, p = {}) {
  const from = num(p.from, 0.05, 0.5, 0.3) * Math.max(0.5, amp(ctx));
  const dur = num(p.dur, 300, 1000, 700);
  return targets.map((target) => ({ target, keys: [
    { t: ctx.t, props: { opacity: 0, "letter-spacing": `${+from.toFixed(3)}em` } },
    { t: ctx.t + dur, props: { opacity: 1, "letter-spacing": "0em" }, ease: EASE.out },
  ] }));
}

/** type-words: words switch on one by one with hard steps (no movement). @param {string[]} targets @param {Ctx} ctx @param {any} [p] @returns {Track[]} */
function typeWords(targets, ctx, p = {}) {
  const step = num(p.stagger, 80, 300, 140);
  return targets.map((target, i) => ({ target, keys: [
    { t: ctx.t + i * step, props: { opacity: 0 } },
    { t: ctx.t + i * step + 1, props: { opacity: 1 }, ease: "step-end" },
  ] }));
}

/** Entry recipes by name, with the target unit each one wants from a text block. */
const ENTRY = Object.freeze({
  "fade-up": { fn: fadeUp, unit: "whole", settle: 300 },
  "pop-overshoot": { fn: popOvershoot, unit: "whole", settle: 380 },
  "mask-up": { fn: maskUp, unit: "lines", settle: 260 },
  "mask-side": { fn: maskSide, unit: "lines", settle: 260 },
  "stagger-up": { fn: staggerUp, unit: "words", settle: 260 },
  "tracking-in": { fn: trackingIn, unit: "whole", settle: 420 },
  "type-words": { fn: typeWords, unit: "words", settle: 140 },
});

module.exports = { ENTRY, fadeUp, popOvershoot, maskUp, maskSide, staggerUp, trackingIn, typeWords, num };
