// @ts-check
"use strict";
/**
 * counter (video-scenes@2): a number that rolls from a starting value to the approved screen text ("4 h" to "2 min").
 * motion@1 does not interpolate numbers, so the values are rows of a strip that slides on an ease-out stair inside a
 * window; a bar or a label can follow the same stair through the "count" moment. The landing is the scene impact.
 * props: from (label, required for count-up), steps (up to 6 in-between labels), each up to 12 characters.
 */
const { fitSize, box } = require("../video-layouts/type");
const { faceCss, at, esc, label, BlockError } = require("./v2-common");

const COUNT_AT = 450;
const COUNT_MS = 2000;

/** @param {any} input @returns {string[]} rows of the strip, the approved text last */
function rows(input) {
  const props = input.props;
  const steps = props.steps === undefined ? [] : props.steps;
  if (!Array.isArray(steps) || steps.length > 6 || steps.some((s) => typeof s !== "string" || !s.trim() || s.length > 12)) {
    throw new BlockError("props.steps", "steps_invalid", "steps must be up to 6 labels of up to 12 characters");
  }
  const from = props.from === undefined ? null : label(props, "from", "", 12);
  return from ? [from, ...steps.map((/** @type {string} */ s) => s.trim()), input.text] : [input.text];
}

/** @param {any} input */
function shape(input) {
  const list = rows(input);
  const longest = list.reduce((a, b) => (b.length > a.length ? b : a), "");
  const size = fitSize(longest, "display", input.w, [120, ((input.slot && input.slot.size) || [120, 224])[1]]);
  return { list, size, rowH: Math.round(size * 1.116) };
}

/** @param {any} input */
function measure(input) {
  const s = shape(input);
  return { w: input.w, h: s.rowH };
}

/** @param {any} input */
function render(input) {
  const s = shape(input);
  const { prefix: p, rect: r, ctx } = input;
  const counts = s.list.length > 1;
  if (input.action === "count-up" && !counts) throw new BlockError("props.from", "prop_required", "count-up needs a starting value in props.from");
  const strip = s.list.map((v, k) => `<div style="height:${s.rowH}px;${k === s.list.length - 1 && counts ? `color:${ctx.colors.accent};` : ""}">${esc(v)}</div>`).join("");
  const html = `<div data-pid="${p}" data-role="${input.role}" style="${at(r)}overflow:hidden;transform-origin:0% 50%;">`
    + `<div data-pid="${p}-s" style="${faceCss(ctx, "display")}font-size:${s.size}px;line-height:${s.rowH}px;white-space:nowrap;color:${ctx.colors.text};">${strip}</div></div>`;
  const beats = counts ? [{ at: COUNT_AT, recipe: "count-up", targets: [`${p}-s`], params: { rows: s.list.length, rowH: s.rowH, dur: COUNT_MS } }] : [];
  return {
    html,
    boxes: [box(`${p}-v`, s.list[s.list.length - 1], "body", s.size, { x: r.x, y: r.y, w: Math.min(r.w, Math.ceil(s.list[s.list.length - 1].length * s.size * 0.58)), h: s.rowH })],
    units: { whole: [p], lines: [p], words: [p] },
    entryParams: { "pop-overshoot": { from: 0.7, dur: 500 } },
    beats,
    emphasis: [p],
    moments: counts ? { count: { at: COUNT_AT, dur: COUNT_MS, steps: s.list.length - 1 } } : {},
    impact: counts ? COUNT_AT + COUNT_MS : undefined,
    punches: counts ? [COUNT_AT + COUNT_MS] : [],
    settle: 150,
  };
}

module.exports = { text: "screen", entries: ["pop-overshoot", "fade-up", "mask-up"], natural: () => "pop-overshoot", actions: ["count-up"], measure, render };
