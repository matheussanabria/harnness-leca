// @ts-check
"use strict";
/**
 * scene-cards (video-scenes@2): a row of numbered cards (01, 02...) drawn as outlines that fill one by one, as if the
 * scenes of a video were being made. One clip-path track with steps(n) fills them all. After the scene counter lands
 * when there is one. props: count (2 to 6, default 5), highlightLast (bool, default true: the last card is dark).
 */
const { box } = require("../video-layouts/type");
const { faceCss, at, int, rgba } = require("./v2-common");

const HEIGHT = 290;
const GAP = 24;

/** @param {any} input */
const measure = (input) => ({ w: input.w, h: HEIGHT });

/** @param {any} input */
function render(input) {
  const { prefix: p, rect: r, ctx, props } = input;
  const c = ctx.colors;
  const n = int(props, "count", 2, 6, 5);
  const dark = ctx.profile.backgrounds["bg-a"];
  const lastDark = props.highlightLast !== false;
  const cw = (r.w - GAP * (n - 1)) / n;
  const widths = [0.72, 0.6, 0.5, 0.8, 0.55, 0.66];
  const outline = Array.from({ length: n }, () => `<div style="flex:1;border:4px solid ${rgba(c.text, 0.45)};border-radius:24px;"></div>`).join("");
  const filled = Array.from({ length: n }, (_, k) => {
    const last = lastDark && k === n - 1;
    const bg = last ? (ctx.background === "bg-a" ? c.accent : dark.color) : c.text;
    const fg = last ? (ctx.background === "bg-a" ? dark.color : dark.accent) : c.color;
    const bar = (/** @type {number} */ w, /** @type {number} */ top) => `<div style="margin-top:${top}px;height:16px;width:${Math.round(w * 100)}%;border-radius:8px;background:${rgba(fg, last ? 0.45 : 0.35)};"></div>`;
    return `<div style="flex:1;background:${bg};color:${fg};border-radius:24px;padding:22px;">${String(k + 1).padStart(2, "0")}${bar(1, 110)}${bar(widths[k], 14)}</div>`;
  }).join("");
  const row = `display:flex;gap:${GAP}px;position:absolute;left:0;top:0;width:100%;height:${HEIGHT}px;`;
  const html = `<div data-pid="${p}" data-role="${input.role}" style="${at(r)}">`
    + `<div style="${row}">${outline}</div>`
    + `<div data-pid="${p}-f" style="${row}${faceCss(ctx, "mono")}font-size:48px;line-height:1.2;clip-path:inset(0% 100% 0% 0%);">${filled}</div></div>`;
  const count = input.moments && input.moments.count;
  const start = count ? Math.max(400, count.at + count.dur + 450 - input.entryAt) : 400;
  const boxes = Array.from({ length: n }, (_, k) => box(`${p}-n${k}`, String(k + 1).padStart(2, "0"), "label", 48, { x: r.x + k * (cw + GAP) + 22, y: r.y + 22, w: 60, h: 58 }));
  return {
    html,
    boxes,
    units: { whole: [p], lines: [p], words: [p] },
    beats: [{ at: start, recipe: "fill-steps", targets: [`${p}-f`], params: { count: n, perItem: 280 } }],
    moments: { fill: { at: start, dur: n * 280 } },
    settle: 150,
  };
}

module.exports = { text: "none", entries: ["fade-up", "pop-overshoot"], natural: () => "fade-up", actions: [], measure, render };
