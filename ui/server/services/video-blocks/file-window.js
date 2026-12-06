// @ts-check
"use strict";
/**
 * file-window (video-scenes@2, EP-30.21): an editor window with a folder tree or the lines of a file, entering one by
 * one. props: header, items (rows), icons, depth (indent of each row, 0 to 3), highlight (row index), at.
 */
const { box } = require("../video-layouts/type");
const { faceCss, at, esc, icon, label, int, cardTone, rgba } = require("./v2-common");
const { items, icons, revealTimes } = require("./reveal");

const SIZE = 44;
const ROW = 72;
const BAR = 76;
const PAD = 32;

/** @param {any} input */
const measure = (input) => ({ w: input.w, h: BAR + ROW * items(input.props).length + 2 * PAD });

/** @param {any} input */
function render(input) {
  const { prefix: p, rect: r, ctx, props } = input;
  const list = items(props);
  const ic = icons(props, list.length);
  const depth = Array.isArray(props.depth) ? props.depth : [];
  const mark = int(props, "highlight", 0, list.length - 1, -1);
  const header = label(props, "header", "editor");
  const tone = cardTone(ctx);
  const times = revealTimes(input, list.length);
  const dots = Array.from({ length: 3 }, () => `<span style="display:inline-block;width:20px;height:20px;border-radius:10px;background:${rgba(tone.text, 0.4)};margin-right:10px;"></span>`).join("");
  const rows = list.map((text, i) => {
    const indent = Math.max(0, Math.min(3, Number(depth[i]) || 0)) * 44;
    const bg = i === mark ? `background:${rgba(tone.accent, 0.22)};border-radius:12px;` : "";
    const glyph = ic[i] ? `<span style="display:inline-block;width:68px;color:${tone.accent};">${icon(ic[i])}</span>` : "";
    return `<div data-pid="${p}-i${i}" style="height:${ROW}px;line-height:${ROW}px;padding-left:${indent + 12}px;white-space:nowrap;${bg}">${glyph}${esc(text)}</div>`;
  }).join("");
  const html = `<div data-pid="${p}" data-role="${input.role}" style="${at(r)}border-radius:28px;overflow:hidden;background:${tone.color};color:${tone.text};border:3px solid ${tone.border};text-align:left;${faceCss(ctx, "mono")}font-size:${SIZE}px;">`
    + `<div style="height:${BAR}px;line-height:${BAR}px;padding:0 ${PAD}px;background:${rgba(tone.text, 0.1)};">${dots}<span style="margin-left:14px;">${esc(header)}</span></div>`
    + `<div style="padding:${PAD}px;">${rows}</div></div>`;
  return {
    html,
    boxes: list.map((t, i) => box(`${p}-t${i}`, t, "label", SIZE, { x: r.x + PAD, y: r.y + BAR + PAD + i * ROW, w: r.w - 2 * PAD, h: ROW })),
    units: { whole: [p], lines: [p], words: [p] },
    beats: list.map((_, i) => ({ at: times[i], recipe: "fade-up", targets: [`${p}-i${i}`], params: { distance: 20, dur: 250 } })),
  };
}

module.exports = { text: "none", entries: ["fade-up", "pop-overshoot"], natural: () => "pop-overshoot", actions: [], measure, render };
