// @ts-check
"use strict";
/**
 * bar (video-scenes@2): a progress bar. On its own it fills from `from` to `to`; with sync "count" it moves on the
 * same stair as the counter of the scene, so the number and the bar land on the same frame, then takes the end tone.
 * props: from and to (fractions 0 to 1), sync ("count"), size ("thick" 56 px, default, or "thin" 30 px),
 * tone ("text", default, or "accent") and endTone ("accent" or "text", optional).
 */
const { at, rgba, BlockError } = require("./v2-common");

const HEIGHT = { thick: 56, thin: 30 };

/** @param {Record<string, any>} props @param {string} name @param {number} dflt @returns {number} */
function fraction(props, name, dflt) {
  const v = props[name];
  if (v === undefined) return dflt;
  if (typeof v !== "number" || !(v >= 0 && v <= 1)) throw new BlockError(`props.${name}`, "prop_invalid", `${name} must be a fraction from 0 to 1`);
  return v;
}

/** @param {any} props */
const height = (props) => (props.size === "thin" ? HEIGHT.thin : HEIGHT.thick);

/** @param {any} input */
const measure = (input) => ({ w: input.w, h: height(input.props) });

/** @param {any} input */
function render(input) {
  const { prefix: p, rect: r, ctx, props } = input;
  const c = ctx.colors;
  const from = fraction(props, "from", 0);
  const to = fraction(props, "to", 1);
  const h = height(props);
  const fill = props.tone === "accent" ? c.accent : c.text;
  const end = props.endTone === "accent" ? c.accent : props.endTone === "text" ? c.text : null;
  const W = r.w;
  const html = `<div data-pid="${p}" data-role="${input.role}" style="${at(r)}">`
    + `<div style="position:absolute;left:0;top:0;width:100%;height:${h}px;border-radius:${h / 2}px;background:${rgba(c.text, 0.18)};"></div>`
    + `<div data-pid="${p}-f" style="position:absolute;left:0;top:0;width:${Math.round(from * W)}px;height:${h}px;border-radius:${h / 2}px;background:${fill};"></div></div>`;
  const beats = [];
  const count = props.sync === "count" && input.moments && input.moments.count;
  const rel = count ? Math.max(140, count.at - input.entryAt) : 0;
  if (from > 0) beats.push({ at: 0, recipe: "bar-to", targets: [`${p}-f`], params: { from: 0, to: from * W, dur: count ? Math.min(350, rel - 20) : 350 } });
  if (count) {
    beats.push({ at: rel, recipe: "bar-to", targets: [`${p}-f`], params: { from: from * W, to: Math.max(h, to * W), dur: count.dur, steps: count.steps } });
    if (end) beats.push({ at: rel + count.dur, recipe: "tint", targets: [`${p}-f`], params: { from: fill, to: end } });
  } else {
    beats.push({ at: from > 0 ? 400 : 200, recipe: "bar-to", targets: [`${p}-f`], params: { from: from * W, to: Math.max(h, to * W), dur: 1650, linear: true } });
    if (end) beats.push({ at: (from > 0 ? 400 : 200) + 1650, recipe: "tint", targets: [`${p}-f`], params: { from: fill, to: end } });
  }
  return { html, boxes: [], units: { whole: [p], lines: [p], words: [p] }, beats, settle: 120 };
}

module.exports = { text: "none", entries: ["fade-up"], natural: () => "fade-up", actions: [], measure, render };
