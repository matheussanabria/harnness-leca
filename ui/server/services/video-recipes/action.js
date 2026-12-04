// @ts-check
"use strict";
/**
 * Action recipes (motion design 3.2 plus the F3 prototype): the beats a block performs after it arrives, such as a
 * counter rolling, a line drawing itself, a prompt typing or a cursor clicking. Pure functions
 * (targets, ctx, params) -> motion@1 tracks; ctx.t is the absolute start in ms. Positions are px of the block.
 */
const { EASE, ty, stairs } = require("./timeline");
const { num } = require("./entry");
const { hex } = require("./emphasis");

/** @typedef {import("./entry").Track} Track */
/** @typedef {import("./entry").Ctx} Ctx */

/** count-up: a strip of ready-made values slides row by row on an ease-out stair (motion@1 does not interpolate numbers). @param {string[]} targets @param {Ctx} ctx @param {any} p @returns {Track[]} */
function countUp(targets, ctx, p) {
  const rows = num(p.rows, 2, 12, 2);
  const rowH = num(p.rowH, 20, 400, 250);
  const dur = num(p.dur, 800, 2400, 2000);
  return targets.map((target) => ({ target, keys: [
    { t: ctx.t, props: { transform: ty(0) } },
    { t: ctx.t + dur, props: { transform: ty(-(rows - 1) * rowH) }, ease: stairs(rows - 1) },
  ] }));
}

/** bar-to: a bar width moves from one px value to another (optionally on a counter's stair). @param {string[]} targets @param {Ctx} ctx @param {any} p @returns {Track[]} */
function barTo(targets, ctx, p) {
  const dur = num(p.dur, 150, 3000, 600);
  const ease = typeof p.steps === "number" ? stairs(p.steps) : p.linear ? "linear" : EASE.out;
  return targets.map((target) => ({ target, keys: [
    { t: ctx.t, props: { width: `${Math.round(num(p.from, 0, 4000, 0))}px` } },
    { t: ctx.t + dur, props: { width: `${Math.round(num(p.to, 0, 4000, 0))}px` }, ease },
  ] }));
}

/** draw-line: an SVG stroke with pathLength=1 draws itself. @param {string[]} targets @param {Ctx} ctx @param {any} [p] @returns {Track[]} */
function drawLine(targets, ctx, p = {}) {
  const dur = num(p.dur, 150, 6000, 480);
  return targets.map((target) => ({ target, keys: [
    { t: ctx.t, props: { opacity: 0, "stroke-dashoffset": 1 } }, // a round cap shows as a dot before the line starts
    { t: ctx.t + 1, props: { opacity: 1 }, ease: "step-end" },
    { t: ctx.t + dur, props: { "stroke-dashoffset": 0 }, ease: p.linear ? "linear" : EASE.out },
  ] }));
}

/** type-chars: a monospace box widens one character per step (ch units), so a caret after it follows. @param {string[]} targets @param {Ctx} ctx @param {any} p @returns {Track[]} */
function typeChars(targets, ctx, p) {
  const chars = Math.round(num(p.chars, 1, 100, 1));
  const per = num(p.perChar, 25, 160, 50);
  return targets.map((target) => ({ target, keys: [
    { t: ctx.t, props: { width: "0ch" } },
    { t: ctx.t + chars * per, props: { width: `${chars}ch` }, ease: `steps(${chars}, end)` },
  ] }));
}

/** cursor-click: the pointer travels to a point, presses and leaves. `from` and `to` are the pointer tip in px of the block. @param {string[]} targets @param {Ctx} ctx @param {any} p @returns {Track[]} */
function cursorClick(targets, ctx, p) {
  const travel = num(p.travel, 300, 1200, 560);
  const from = /** @type {number[]} */ (p.from);
  const to = /** @type {number[]} */ (p.to);
  const pos = (/** @type {number[]} */ q, /** @type {number} */ s) => `translate(${Math.round(q[0])}px, ${Math.round(q[1])}px) scale(${s})`;
  return targets.map((target) => ({ target, keys: [
    { t: ctx.t, props: { opacity: 0, transform: pos(from, 1) } },
    { t: ctx.t + 120, props: { opacity: 1 } },
    { t: ctx.t + travel, props: { transform: pos(to, 1) }, ease: EASE.out },
    { t: ctx.t + travel + 110, props: { transform: pos(to, 0.82) }, ease: EASE.out },
    { t: ctx.t + travel + 300, props: { transform: pos(to, 1) }, ease: EASE.pop },
    { t: ctx.t + travel + 900, props: { opacity: 0, transform: pos([to[0] + 90, to[1] + 140], 1) }, ease: EASE.out },
  ] }));
}

/** press: a button sinks and comes back. @param {string[]} targets @param {Ctx} ctx @returns {Track[]} */
function press(targets, ctx) {
  return targets.map((target) => ({ target, keys: [
    { t: ctx.t, props: { transform: "scale(1)" } },
    { t: ctx.t + 110, props: { transform: "scale(0.86)" }, ease: EASE.out },
    { t: ctx.t + 330, props: { transform: "scale(1)" }, ease: EASE.pop },
  ] }));
}

/** ripple: a ring grows and fades from the pressed point. @param {string[]} targets @param {Ctx} ctx @param {any} [p] @returns {Track[]} */
function ripple(targets, ctx, p = {}) {
  const dur = num(p.dur, 300, 1200, 650);
  return targets.map((target) => ({ target, keys: [
    { t: ctx.t, props: { opacity: 0.9, transform: "scale(1)" } },
    { t: ctx.t + dur, props: { opacity: 0, transform: "scale(2.6)" }, ease: EASE.out },
  ] }));
}

/** toggle-flip: targets [track, knob]; the knob slides and the track takes the accent colour. @param {string[]} targets @param {Ctx} ctx @param {any} p @returns {Track[]} */
function toggleFlip(targets, ctx, p) {
  const [trackId, knobId] = targets;
  return [
    { target: knobId, keys: [
      { t: ctx.t, props: { transform: "translateX(0px)" } },
      { t: ctx.t + 320, props: { transform: `translateX(${Math.round(num(p.dx, 20, 400, 90))}px)` }, ease: EASE.pop },
    ] },
    { target: trackId, keys: [
      { t: ctx.t, props: { "background-color": hex(p.off, "#4A4642") } },
      { t: ctx.t + 220, props: { "background-color": hex(p.on, "#F08A5D") }, ease: EASE.out },
    ] },
  ];
}

/** stamp-drop: a rotated stamp falls from 2.4x onto the card. @param {string[]} targets @param {Ctx} ctx @param {any} [p] @returns {Track[]} */
function stampDrop(targets, ctx, p = {}) {
  const rot = num(p.rotate, -20, 20, -10);
  return targets.map((target) => ({ target, keys: [
    { t: ctx.t, props: { opacity: 0, transform: `rotate(${rot}deg) scale(2.4)` } },
    { t: ctx.t + 380, props: { opacity: 1, transform: `rotate(${rot}deg) scale(1)` }, ease: EASE.pop },
  ] }));
}

/** fill-steps: one clip-path track with steps(n) fills n cards left to right. @param {string[]} targets @param {Ctx} ctx @param {any} p @returns {Track[]} */
function fillSteps(targets, ctx, p) {
  const n = Math.round(num(p.count, 1, 12, 5));
  const per = num(p.perItem, 120, 600, 280);
  return targets.map((target) => ({ target, keys: [
    { t: ctx.t, props: { "clip-path": "inset(0% 100% 0% 0%)" } },
    { t: ctx.t + n * per, props: { "clip-path": "inset(0% 0% 0% 0%)" }, ease: `steps(${n}, end)` },
  ] }));
}

/** timer-head: a dot rides the ring once, in step with the arc being drawn. @param {string[]} targets @param {Ctx} ctx @param {any} p @returns {Track[]} */
function timerHead(targets, ctx, p) {
  const dur = num(p.dur, 500, 8000, 2750);
  return targets.map((target) => ({ target, keys: [
    { t: ctx.t - 100, props: { opacity: 0, transform: "rotate(0deg)" } },
    { t: ctx.t, props: { opacity: 1 } },
    { t: ctx.t + dur, props: { transform: "rotate(360deg)" }, ease: "linear" },
  ] }));
}

/** tint: a shape takes another fill colour (a bar that lands). @param {string[]} targets @param {Ctx} ctx @param {any} p @returns {Track[]} */
function tint(targets, ctx, p) {
  return targets.map((target) => ({ target, keys: [
    { t: ctx.t, props: { "background-color": hex(p.from, "#FFFFFF") } },
    { t: ctx.t + num(p.dur, 120, 600, 250), props: { "background-color": hex(p.to, "#000000") }, ease: EASE.out },
  ] }));
}

const ACTION = Object.freeze({
  tint: { fn: tint },
  "count-up": { fn: countUp },
  "bar-to": { fn: barTo },
  "draw-line": { fn: drawLine },
  "type-chars": { fn: typeChars },
  "cursor-click": { fn: cursorClick },
  press: { fn: press },
  ripple: { fn: ripple },
  "toggle-flip": { fn: toggleFlip },
  "stamp-drop": { fn: stampDrop },
  "fill-steps": { fn: fillSteps },
  "timer-head": { fn: timerHead },
});

module.exports = { ACTION, countUp, barTo, drawLine, typeChars, cursorClick, press, ripple, toggleFlip, stampDrop, fillSteps, timerHead, tint };
