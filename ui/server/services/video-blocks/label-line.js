// @ts-check
"use strict";
/**
 * label-line (video-scenes@2): one line of text: a sub-line, a comparison label or a meta label. The text comes from
 * the approved screen text; a block with role "label" may carry a short free label in props.text instead.
 * props: text (role label only, up to 24 characters), font ("body" default, "sans" or "mono"), icon (allowlisted,
 * before the text, in the accent colour), strike (bool: a line crosses it out after the scene counter lands).
 */
const { fitSize, textWidth, box } = require("../video-layouts/type");
const { faceCss, at, esc, icon, iconProp } = require("./v2-common");

const FACE = { body: "body", sans: "sans", mono: "mono" };
const STRIKE_CENTER = 0.52;
const MASKED = new Set(["mask-up", "mask-side"]);

/** @param {any} input */
function shape(input) {
  const face = /** @type {"body" | "sans" | "mono"} */ (Object.prototype.hasOwnProperty.call(FACE, input.props.font) ? /** @type {Record<string, string>} */ (FACE)[input.props.font] : "body");
  const ic = iconProp(input.props);
  const range = (input.slot && input.slot.size) || [56, 64];
  const extra = ic ? 1.6 : 0; // icon plus gap, in em
  let size = range[1];
  for (; size > range[0]; size -= 2) if (textWidth(input.text, size, face) + extra * size <= input.w) break;
  const textW = Math.min(input.w, textWidth(input.text, size, face) + Math.round(extra * size));
  return { face, ic, size, lineH: Math.round(size * 1.3), textW };
}

/** @param {any} input */
function measure(input) {
  const s = shape(input);
  return { w: s.textW, h: s.lineH };
}

/** @param {any} input */
function render(input) {
  const s = shape(input);
  const { prefix: p, rect: r, ctx } = input;
  const c = ctx.colors;
  const clip = MASKED.has(input.entry) ? "overflow:hidden;" : "";
  const lead = s.ic ? `${icon(s.ic, `color:${c.accent};`)}&nbsp; ` : "";
  let strike = "";
  const beats = [];
  if (input.props.strike) {
    // centred on the x-height of the text (52% of the line box, checked against the render) and nearly flat, so it crosses the middle of every letter
    strike = `<svg style="position:absolute;left:-12px;top:${Math.round(s.lineH * STRIKE_CENTER) - 20}px;" width="${r.w + 24}" height="40" viewBox="0 0 ${r.w + 24} 40" fill="none">`
      + `<path data-pid="${p}-x" d="M6 23 L ${Math.round(r.w * 0.95) + 18} 17" pathLength="1" stroke="${c.accent}" stroke-width="10" stroke-linecap="round" stroke-dasharray="1 1" stroke-dashoffset="1"/></svg>`;
    const count = input.moments && input.moments.count;
    beats.push({ at: count ? Math.max(500, count.at + count.dur + 100 - input.entryAt) : 800, recipe: "draw-line", targets: [`${p}-x`], params: { dur: 350 } });
  }
  const html = `<div data-pid="${p}" data-role="${input.role}" style="${at(r)}${clip}">`
    + `<div data-pid="${p}-t" style="${faceCss(ctx, s.face === "sans" ? "sans-flat" : s.face)}font-size:${s.size}px;line-height:${s.lineH}px;white-space:nowrap;text-align:${input.slot && input.slot.align === "right" ? "right" : "left"};color:${c.text};">${lead}${esc(input.text)}</div>${strike}</div>`;
  const kind = s.size >= 56 ? "body" : "label";
  return {
    html,
    boxes: [box(`${p}-t`, input.text, kind, s.size, { x: r.x, y: r.y, w: s.textW, h: s.lineH })],
    units: { whole: [`${p}-t`], lines: [`${p}-t`], words: [`${p}-t`] },
    beats,
  };
}

module.exports = { text: "label", entries: ["fade-up", "mask-up", "mask-side", "tracking-in", "pop-overshoot"], natural: () => "fade-up", actions: [], measure, render };
