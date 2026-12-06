// @ts-check
"use strict";
/**
 * key-phrase (video-scenes@2): the key words of a scene in large display italic ("uma frase.", "um toque."), sized to
 * the widest that fits the slot on one line, with an optional hand-drawn underline that draws itself.
 * props: underline (bool), highlight (bool: starts in the text colour and takes the accent on its beat),
 * tone "accent" (default without highlight) or "text".
 */
const { fitItalic, italicWidth, box } = require("../video-layouts/type");
const { faceCss, at, esc, BlockError } = require("./v2-common");

const UNDERLINE_H = 70;
const FRAME_EDGE = 1040; // the emphasis never pushes the phrase past this x

/** @param {any} input */
function shape(input) {
  const size = fitItalic(input.text, input.w, (input.slot && input.slot.size) || [110, 160]);
  // EP-30.21: a phrase that leaves the frame even at the smallest size is refused here, not only at export
  if (italicWidth(input.text, size) > input.w + 40) throw new BlockError("screen", "text_too_wide", `"${input.text}" does not fit one line; use a headline block, which wraps, or a shorter screen text`);
  const textW = Math.min(input.w, italicWidth(input.text, size));
  return { size, textW, lineH: Math.round(size * 1.1), underline: Boolean(input.props.underline) };
}

/** @param {any} input */
function measure(input) {
  const s = shape(input);
  return { w: input.w, h: s.lineH + (s.underline ? UNDERLINE_H + Math.round(s.size * 0.06) : 0) };
}

/** @param {any} input */
function render(input) {
  const s = shape(input);
  const { prefix: p, rect: r, ctx } = input;
  const c = ctx.colors;
  const highlight = Boolean(input.props.highlight);
  const tone = highlight ? c.text : input.props.tone === "text" ? c.text : c.accent;
  const center = input.slot && input.slot.align === "center";
  const textX = center ? (r.w - s.textW) / 2 : 0;
  const origin = center ? "50% 60%" : "20% 60%";
  let underline = "";
  const beats = [];
  if (s.underline) {
    const uw = Math.round(center ? s.textW * 0.8 : s.textW * 0.72);
    const ux = Math.round(center ? (r.w - uw) / 2 : textX + s.textW - uw);
    const stroke = highlight ? c.accent : c.text;
    underline = `<svg style="position:absolute;left:${ux}px;top:${s.lineH + Math.round(s.size * 0.06)}px;" width="${uw}" height="${UNDERLINE_H}" viewBox="0 0 ${uw} ${UNDERLINE_H}" fill="none">`
      + `<path data-pid="${p}-u" d="M10 44 C ${Math.round(uw * 0.28)} 14, ${Math.round(uw * 0.65)} 12, ${uw - 10} 30" pathLength="1" stroke="${stroke}" stroke-width="13" stroke-linecap="round" stroke-dasharray="1 1" stroke-dashoffset="1"/></svg>`;
    beats.push({ at: 650, recipe: "draw-line", targets: [`${p}-u`], params: { dur: 460 } });
  }
  const html = `<div data-pid="${p}" data-role="${input.role}" style="${at(r)}">`
    + `<div data-pid="${p}-t" style="position:absolute;left:0;top:0;width:100%;${faceCss(ctx, "italic")}font-size:${s.size}px;line-height:${s.lineH}px;white-space:nowrap;text-align:${center ? "center" : "left"};color:${tone};transform-origin:${origin};">${esc(input.text)}</div>${underline}</div>`;
  return {
    html,
    boxes: [box(`${p}-t`, input.text, "body", s.size, { x: r.x + textX, y: r.y, w: s.textW, h: s.lineH })],
    units: { whole: [`${p}-t`], lines: [`${p}-t`], words: [`${p}-t`] },
    beats,
    emphasis: [`${p}-t`],
    peak: 1 + Math.max(0.02, Math.min(0.1, (FRAME_EDGE - r.x - textX - s.textW) / s.textW)),
    settle: 220,
    accent: highlight ? { target: `${p}-t`, from: c.text, to: c.accent } : null,
  };
}

module.exports = { text: "screen", entries: ["tracking-in", "pop-overshoot", "fade-up"], natural: () => "tracking-in", actions: [], measure, render };
