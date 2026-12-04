// @ts-check
"use strict";
/**
 * icon-flow (video-scenes@2, EP-30.21): icon nodes with a label, shown step by step, linked by arrows.
 * props: items, icons, dir ("row", default, or "column"), arrows (default true), at.
 */
const { textWidth, box } = require("../video-layouts/type");
const { faceCss, at, esc, icon, BlockError } = require("./v2-common");
const { items, icons, revealTimes } = require("./reveal");

const SIZE = 44;
const NODE = 140;
const ARROW = 70;
const COL_H = NODE;

/** @param {any} input */
function shape(input) {
  const list = items(input.props);
  const column = input.props.dir === "column";
  const arrows = input.props.arrows !== false;
  const gap = arrows ? ARROW : 24;
  if (!column && list.length > 4) throw new BlockError("props.items", "items_invalid", "a row holds at most 4 nodes; use dir column");
  const cell = column ? input.w : Math.floor((input.w - gap * (list.length - 1)) / list.length);
  const room = column ? input.w - NODE - 32 : cell;
  const wide = list.find((t) => textWidth(t, SIZE, "sans") > room);
  if (wide && (column || wide.split(" ").some((w) => textWidth(w, SIZE, "sans") > room))) throw new BlockError("props.items", "text_too_wide", `"${wide}" does not fit its node; use a shorter label or dir column`);
  const lines = !column && wide ? 2 : 1;
  const h = column ? list.length * COL_H + (list.length - 1) * gap : NODE + 16 + lines * 56;
  return { list, column, arrows, gap, cell, h };
}

/** @param {any} input */
const measure = (input) => ({ w: input.w, h: shape(input).h });

/** @param {any} input */
function render(input) {
  const s = shape(input);
  const { prefix: p, rect: r, ctx } = input;
  const ic = icons(input.props, s.list.length);
  const times = revealTimes(input, s.list.length);
  const accent = ctx.colors.accent;
  const widest = Math.max(...s.list.map((t) => textWidth(t, SIZE, "sans")));
  const left = s.column ? Math.max(0, Math.round((r.w - NODE - 32 - widest) / 2)) : 0; // estimate, for the lint boxes only
  const tile = (/** @type {number} */ i) => `<span style="display:inline-block;width:${NODE}px;height:${NODE}px;line-height:${NODE - 8}px;border:4px solid ${accent};border-radius:36px;color:${accent};font-size:64px;text-align:center;flex:none;">${ic[i] ? icon(ic[i]) : ""}</span>`;
  const nodes = s.list.map((text, i) => {
    const body = s.column
      ? `<div style="display:flex;align-items:center;gap:32px;">${tile(i)}<span style="white-space:nowrap;">${esc(text)}</span></div>`
      : `<div style="text-align:center;">${tile(i)}<div style="margin-top:16px;line-height:56px;">${esc(text)}</div></div>`;
    const arrow = !s.arrows || !i ? "" : s.column
      ? `<div style="position:absolute;left:${(NODE - 44) / 2}px;top:${-s.gap + 12}px;color:${accent};font-size:44px;line-height:44px;">${icon("arrow-down")}</div>`
      : `<div style="position:absolute;left:${-s.gap + 14}px;top:${(NODE - 40) / 2}px;color:${accent};font-size:40px;line-height:40px;">${icon("arrow-right")}</div>`;
    return `<div data-pid="${p}-i${i}" style="position:relative;${s.column ? "" : `width:${s.cell}px;`}">${arrow}${body}</div>`;
  }).join("");
  const stack = s.column ? "flex-direction:column;align-items:flex-start;" : "flex-direction:row;";
  const html = `<div data-pid="${p}" data-role="${input.role}" style="${at(r)}display:flex;justify-content:center;${faceCss(ctx, "sans")}font-size:${SIZE}px;">`
    + `<div style="display:flex;${stack}gap:${s.gap}px;">${nodes}</div></div>`;
  return {
    html,
    boxes: s.list.map((t, i) => box(`${p}-t${i}`, t, "label", SIZE, s.column
      ? { x: r.x + left + NODE + 32, y: r.y + i * (COL_H + s.gap) + 40, w: r.w - left - NODE - 32, h: 60 }
      : { x: r.x + i * (s.cell + s.gap), y: r.y + NODE + 16, w: s.cell, h: 56 })),
    units: { whole: [p], lines: [p], words: [p] },
    beats: s.list.map((_, i) => ({ at: times[i], recipe: "pop-overshoot", targets: [`${p}-i${i}`], params: { from: 0.6, dur: 420 } })),
  };
}

module.exports = { text: "none", entries: ["fade-up"], natural: () => "fade-up", actions: [], measure, render };
