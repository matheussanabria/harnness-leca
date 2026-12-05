// @ts-check
"use strict";
/**
 * icon-list (video-scenes@2, EP-30.21): bullet points with an icon. Each one is faint until the voice reaches its word.
 * props: items, icons, at (see reveal.js).
 */
const { textWidth, box } = require("../video-layouts/type");
const { faceCss, at, esc, icon } = require("./v2-common");
const { items, icons, revealTimes } = require("./reveal");

const SIZE = 56;
const ROW = 72;
const ICON_W = 104;

/** @param {any} input */
function measure(input) {
  const list = items(input.props);
  const w = Math.min(input.w, ICON_W + Math.max(...list.map((t) => textWidth(t, SIZE, "sans"))) + 24);
  return { w, h: ROW * list.length };
}

/** @param {any} input */
function render(input) {
  const { prefix: p, rect: r, ctx } = input;
  const list = items(input.props);
  const ic = icons(input.props, list.length);
  const times = revealTimes(input, list.length);
  const row = (/** @type {string} */ text, /** @type {number} */ i) => `<span style="display:inline-block;width:${ICON_W}px;color:${ctx.colors.accent};">${ic[i] ? icon(ic[i]) : ""}</span>${esc(text)}`;
  const cell = (/** @type {number} */ i) => `grid-area:${i + 1}/1;height:${ROW}px;line-height:${ROW}px;white-space:nowrap;`;
  const ghost = (/** @type {string} */ t, /** @type {number} */ i) => `<div style="${cell(i)}opacity:.25;"><span style="display:inline-block;width:${ICON_W}px;">${ic[i] ? icon(ic[i]) : ""}</span><span class="il-ghost" data-label="${esc(t)}"></span></div>`;
  // the browser centres the list by its real width; the faint copy is CSS content, decoration the DOM lint must not read
  const html = `<div data-pid="${p}" data-role="${input.role}" style="${at({ ...r, x: (ctx.size.w - input.w) / 2, w: input.w })}display:flex;justify-content:center;align-items:flex-start;${faceCss(ctx, "sans")}font-size:${SIZE}px;">`
    + `<style>[data-pid="${p}"] .il-ghost::after{content:attr(data-label)}</style><div style="display:grid;text-align:left;">`
    + list.map((t, i) => `${ghost(t, i)}<div data-pid="${p}-i${i}" style="${cell(i)}">${row(t, i)}</div>`).join("") + "</div></div>";
  return {
    html,
    boxes: list.map((t, i) => box(`${p}-t${i}`, t, "body", SIZE, { x: r.x + ICON_W, y: r.y + i * ROW, w: r.w - ICON_W, h: ROW })),
    units: { whole: [p], lines: [p], words: [p] },
    beats: list.map((_, i) => ({ at: times[i], recipe: "fade-up", targets: [`${p}-i${i}`], params: { distance: 16, dur: 250 } })),
  };
}

module.exports = { text: "none", entries: ["fade-up"], natural: () => "fade-up", actions: [], measure, render };
