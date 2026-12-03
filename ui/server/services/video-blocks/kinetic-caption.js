// @ts-check
"use strict";
/**
 * kinetic-caption: a short phrase whose words enter one by one (EP-30.03).
 * props: text, accentWords (list), wordTimes (optional list of ms inside the scene, one per word, from EP-30.08),
 *        slot (top | center | bottom, default bottom, inside the safe box).
 * The size is the medium level of the profile, never below the caption floor (EP-30.15).
 */
const { BlockError, esc, px, sceneColors, font, at, track, compose, slotWidth, fontPx, textBox, reqText, textList } = require("./common");

const IN_MS = 220;

/** @param {string} w @returns {string} */
const norm = (w) => w.replace(/[.,!?;:"'()]/g, "").toLowerCase();

/** @param {any} ctx @param {number} n @param {unknown} given @returns {number[]} start of each word, ms inside the scene */
function wordStarts(ctx, n, given) {
  if (given === undefined) return Array.from({ length: n }, (_, i) => Math.round((i * ctx.dur) / n));
  const ok = Array.isArray(given) && given.length === n && given.every((t, i) => Number.isFinite(t) && t >= 0 && t <= ctx.dur && (i === 0 || t >= given[i - 1]));
  if (!ok) throw new BlockError("props.wordTimes", "prop_invalid", `wordTimes must be ${n} increasing times between 0 and ${ctx.dur} ms`);
  return /** @type {number[]} */ (given).map(Math.round);
}

/** @param {Record<string, any>} props @param {any} ctx */
function render(props, ctx) {
  const text = reqText(props, "text");
  const words = text.split(/\s+/).filter(Boolean);
  const accent = new Set(textList(props, "accentWords", 8, 40).map(norm));
  const starts = wordStarts(ctx, words.length, props.wordTimes);
  const c = sceneColors(ctx);
  const size = fontPx(ctx, ctx.profile.textScale.medium, "caption");
  const rise = px(ctx, 18);
  const spans = words.map((w, i) => {
    const hot = accent.has(norm(w));
    return `<span data-pid="${ctx.prefix}-w${i}" style="display:inline-block;color:${hot ? c.accent : c.text};font-weight:${hot ? 700 : 600};">${esc(w)}</span>`;
  });
  const inner = `<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:0 ${px(ctx, 16)}px;font-family:${font(ctx, "display")};font-size:${size}px;line-height:1.18;text-align:center;overflow-wrap:anywhere;">${spans.join("")}</div>`;
  const tracks = words.map((_, i) => track(`${ctx.prefix}-w${i}`, [
    { t: at(ctx, starts[i]), props: { opacity: 0, transform: `translateY(${rise}px)` } },
    { t: at(ctx, starts[i] + IN_MS), props: { opacity: 1, transform: "translateY(0px)" }, ease: "ease-out" },
  ]));
  const box = textBox(ctx, { pid: ctx.prefix, text, size, kind: "caption", family: "display", width: slotWidth(ctx, props.slot, "bottom"), lh: 1.18 });
  return compose(ctx, props, "bottom", inner, { tracks, items: [box], minDuration: starts[starts.length - 1] + IN_MS + 200 });
}

module.exports = { render };
