// @ts-check
"use strict";
/**
 * pill (video-scenes@2): a rounded chip with an icon ("5 cenas prontas", "o passo a passo ->"). The text comes from the
 * approved screen text, or from props.text when the block has role "label" (up to 24 characters, part of hash A2).
 * props: text (role label only), icon (allowlisted), iconAfter (bool), tone ("dark", default, or "accent"),
 * font ("mono", default, or "sans").
 */
const { textWidth, box } = require("../video-layouts/type");
const { faceCss, at, esc, icon, iconProp, cardTone } = require("./v2-common");

/** @param {any} input */
function shape(input) {
  const face = input.props.font === "sans" ? "sans" : "mono";
  const ic = iconProp(input.props);
  const range = (input.slot && input.slot.size) || [44, 48];
  const iconEm = ic ? 1.6 : 0;
  let size = range[1];
  const width = (/** @type {number} */ s) => textWidth(input.text, s, face) + Math.round(iconEm * s) + 2 * Math.round(s * 0.72);
  for (; size > range[0]; size -= 2) if (width(size) <= input.w) break;
  return { face, ic, size, h: Math.round(size * (face === "mono" ? 1.83 : 1.75)), pad: Math.round(size * 0.72), w: Math.min(input.w, width(size)) };
}

/** @param {any} input */
function measure(input) {
  const s = shape(input);
  return { w: s.w, h: s.h };
}

/** @param {any} input */
function render(input) {
  const s = shape(input);
  const { prefix: p, rect: r, ctx } = input;
  const dark = cardTone(ctx);
  const ink = ctx.profile.backgrounds["bg-a"];
  const accent = input.props.tone === "accent";
  const bg = accent ? ink.accent : dark.color;
  const fg = accent ? ink.color : dark.text;
  const ic = s.ic ? icon(s.ic, `color:${accent ? ink.color : ink.accent};`) : "";
  const content = input.props.iconAfter ? `${esc(input.text)}&nbsp; ${ic}` : `${ic ? `${ic}&nbsp; ` : ""}${esc(input.text)}`;
  const html = `<div data-pid="${p}" data-role="${input.role}" style="${at(r)}transform-origin:20% 50%;">`
    + `<div style="height:${s.h}px;padding:0 ${s.pad}px;border-radius:${s.h / 2}px;background:${bg};color:${fg};${faceCss(ctx, /** @type {any} */ (s.face === "sans" ? "sans-flat" : s.face))}font-size:${s.size}px;line-height:${s.h}px;white-space:nowrap;display:inline-block;">${content}</div></div>`;
  return {
    html,
    boxes: [box(`${p}-t`, input.text, s.size >= 56 ? "body" : "label", s.size, { x: r.x + s.pad, y: r.y, w: s.w - 2 * s.pad, h: s.h })],
    units: { whole: [p], lines: [p], words: [p] },
    entryParams: { "pop-overshoot": { from: 0.5, dur: 520 } },
    beats: [],
    emphasis: [p],
  };
}

module.exports = { text: "label", entries: ["pop-overshoot", "fade-up", "tracking-in"], natural: () => "pop-overshoot", actions: [], measure, render };
