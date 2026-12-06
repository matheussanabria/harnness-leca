// @ts-check
"use strict";
/**
 * headline (video-scenes@2): the lead sentence of a scene, from the approved screen text. The template slot gives the
 * size range and the line limit; the entry recipe decides the markup: one window per line (mask-up, mask-side), one
 * span per word (stagger-up, type-words) or one element (fade-up, pop-overshoot, tracking-in).
 * props: accentWords (up to 4 words of the text in the accent colour), style "sans" (default) or "serif", glow (bool).
 */
const { fitLines } = require("../video-layouts/type");
const { faceCss, at, esc, BlockError } = require("./v2-common");
const { box } = require("../video-layouts/type");

const UNIT = { "mask-up": "lines", "mask-side": "lines", "stagger-up": "words", "type-words": "words" };

/** @param {any} input */
function shape(input) {
  const face = input.props.style === "serif" ? "display" : "sans";
  const range = (input.slot && input.slot.size) || [80, 110];
  const fit = fitLines(input.text, face, input.w, range, (input.slot && input.slot.lines) || 2);
  const unit = /** @type {Record<string, string>} */ (UNIT)[input.entry] || "whole";
  const lineH = Math.round(fit.size * (unit === "lines" ? 1.166 : 1.08));
  return { face, size: fit.size, lines: fit.lines, unit, lineH };
}

/** @param {any} props @param {string} text @returns {Set<string>} */
function accents(props, text) {
  const list = props.accentWords === undefined ? [] : props.accentWords;
  const words = new Set(text.toLowerCase().split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, "")));
  if (!Array.isArray(list) || list.length > 4 || list.some((w) => typeof w !== "string" || !words.has(w.toLowerCase()))) {
    throw new BlockError("props.accentWords", "accent_invalid", "accentWords must be up to 4 words that appear in the text");
  }
  return new Set(list.map((w) => w.toLowerCase()));
}

/** @param {any} input */
function measure(input) {
  const s = shape(input);
  return { w: input.w, h: s.lines.length * s.lineH };
}

/** @param {any} input */
function render(input) {
  const s = shape(input);
  const { prefix: p, rect: r, ctx } = input;
  const acc = accents(input.props, input.text);
  const align = input.slot && input.slot.align === "center" ? "center" : input.slot && input.slot.align === "right" ? "right" : "left";
  const word = (/** @type {string} */ w) => (acc.has(w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")) ? `<span style="color:${ctx.colors.accent};">${esc(w)}</span>` : esc(w));
  /** @type {{ whole: string[], lines: string[], words: string[] }} */
  const units = { whole: [p], lines: [], words: [] };
  let inner;
  if (s.unit === "lines") {
    inner = s.lines.map((line, k) => {
      units.lines.push(`${p}-l${k}`);
      return `<div style="position:absolute;left:0;top:${k * s.lineH}px;width:100%;height:${s.lineH}px;overflow:hidden;white-space:nowrap;text-align:${align};"><span data-pid="${p}-l${k}" style="display:inline-block;">${line.split(" ").map(word).join(" ")}</span></div>`;
    }).join("");
  } else if (s.unit === "words") {
    let n = 0;
    inner = `<div style="white-space:nowrap;text-align:${align};">${s.lines.map((line) => line.split(" ").map((w) => {
      units.words.push(`${p}-w${n}`);
      return `<span data-pid="${p}-w${n++}" style="display:inline-block;">${word(w)}</span>`;
    }).join(" ")).join("<br>")}</div>`;
  } else {
    inner = `<div style="white-space:nowrap;text-align:${align};">${s.lines.map((line) => line.split(" ").map(word).join(" ")).join("<br>")}</div>`;
  }
  const html = `<div data-pid="${p}" data-role="${input.role}" style="${at(r)}${faceCss(ctx, /** @type {any} */ (s.face))}font-size:${s.size}px;line-height:${s.lineH}px;color:${ctx.colors.text};transform-origin:0% 50%;">${inner}</div>`;
  const boxes = s.lines.map((line, k) => box(`${p}-line${k}`, line, "body", s.size, { x: r.x, y: r.y + k * s.lineH, w: Math.min(r.w, Math.ceil(line.length * s.size * 0.6)), h: s.lineH }));
  const beats = input.props.glow ? [{ at: 750, recipe: "glow", targets: [p], params: { color: ctx.colors.accent } }] : [];
  const count = s.unit === "lines" ? units.lines.length : s.unit === "words" ? units.words.length : 1;
  return { html, boxes, units, beats, settle: s.unit === "whole" ? undefined : Math.min(600, count * 90 + 100) };
}

module.exports = {
  text: "screen",
  entries: ["stagger-up", "mask-up", "mask-side", "type-words", "fade-up", "pop-overshoot", "tracking-in"],
  natural: (/** @type {any} */ props) => (props.style === "serif" ? "tracking-in" : "stagger-up"),
  actions: [],
  measure,
  render,
};
