// @ts-check
"use strict";
/**
 * timer-ring (video-scenes@2): a number from the approved screen text inside a ring that sweeps like a timer for the
 * rest of the scene, a dot riding its head. The number is the entry target (a strong pop) and the emphasis target.
 * props: none.
 */
const { fitSize, box } = require("../video-layouts/type");
const { faceCss, at, esc, rgba } = require("./v2-common");

const SIZE = 500;
const R = 232;

/** @param {any} input */
const measure = (input) => ({ w: Math.min(SIZE, input.w), h: Math.min(SIZE, input.w) });

/** @param {any} input */
function render(input) {
  const { prefix: p, rect: r, ctx } = input;
  const c = ctx.colors;
  const d = r.w;
  const k = d / SIZE;
  const size = fitSize(input.text, "display", d * 0.8, [120, Math.round(260 * k)]);
  const ring = `<svg style="position:absolute;left:0;top:0;" width="${d}" height="${d}" viewBox="0 0 ${SIZE} ${SIZE}" fill="none"><g transform="rotate(-90 250 250)">`
    + `<circle cx="250" cy="250" r="${R}" stroke="${rgba(c.text, 0.14)}" stroke-width="16"/>`
    + `<circle data-pid="${p}-arc" cx="250" cy="250" r="${R}" pathLength="1" stroke="${c.accent}" stroke-width="16" stroke-linecap="round" stroke-dasharray="1 1" stroke-dashoffset="1"/></g></svg>`;
  const head = `<div data-pid="${p}-head" style="position:absolute;left:0;top:0;width:${d}px;height:${d}px;opacity:0;">`
    + `<div style="position:absolute;left:${Math.round(d / 2 - 22 * k)}px;top:${Math.round(-4 * k)}px;width:${Math.round(44 * k)}px;height:${Math.round(44 * k)}px;border-radius:50%;background:${c.text};box-shadow:0 0 0 ${Math.round(10 * k)}px ${rgba(c.accent, 0.35)};"></div></div>`;
  const num = `<div data-pid="${p}-n" style="position:absolute;left:0;top:0;width:${d}px;height:${d}px;display:flex;align-items:center;justify-content:center;${faceCss(ctx, "display")}font-size:${size}px;line-height:1;letter-spacing:-0.04em;color:${c.text};">${esc(input.text)}</div>`;
  const sweep = Math.max(600, input.remaining + 150);
  return {
    html: `<div data-pid="${p}" data-role="${input.role}" style="${at(r)}">${ring}${head}${num}</div>`,
    boxes: [box(`${p}-n`, input.text, "body", size, { x: r.x + d * 0.15, y: r.y + (d - size) / 2, w: d * 0.7, h: size })],
    units: { whole: [`${p}-n`], lines: [`${p}-n`], words: [`${p}-n`] },
    entryParams: { "pop-overshoot": { from: 0.3, dur: 560 } },
    beats: [
      { at: -200, recipe: "draw-line", targets: [`${p}-arc`], params: { dur: sweep, linear: true }, hold: true },
      { at: -200, recipe: "timer-head", targets: [`${p}-head`], params: { dur: sweep }, hold: true },
    ],
    emphasis: [`${p}-n`],
  };
}

module.exports = { text: "screen", entries: ["pop-overshoot", "fade-up", "tracking-in"], natural: () => "pop-overshoot", actions: [], measure, render };
