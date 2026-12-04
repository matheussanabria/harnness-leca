// @ts-check
"use strict";
/**
 * Colour maths of the DOM lint (EP-30.17 F3b, rule L8): parse the `rgb()` and `rgba()` strings the browser reports,
 * composite a chain of translucent layers over each other and compute the WCAG 2 contrast ratio. Pure.
 */

/** @typedef {{ r: number, g: number, b: number, a: number }} Rgba */

/** @param {string} css a computed colour: "rgb(1, 2, 3)", "rgba(1, 2, 3, 0.5)" or "color(srgb 0.1 0.2 0.3 / 0.5)" @returns {Rgba | null} */
function parseColor(css) {
  const text = String(css || "").trim();
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/.exec(text);
  if (rgb) return { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]), a: rgb[4] === undefined ? 1 : alpha(rgb[4]) };
  const srgb = /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/.exec(text);
  if (srgb) return { r: Number(srgb[1]) * 255, g: Number(srgb[2]) * 255, b: Number(srgb[3]) * 255, a: srgb[4] === undefined ? 1 : alpha(srgb[4]) };
  return null;
}

/** @param {string} v @returns {number} an alpha written as 0.5 or 50% */
const alpha = (v) => (v.endsWith("%") ? Number(v.slice(0, -1)) / 100 : Number(v));

/** @param {Rgba} top @param {Rgba} under @returns {Rgba} `top` painted over `under` */
function over(top, under) {
  const a = top.a + under.a * (1 - top.a);
  if (a <= 0) return { r: 0, g: 0, b: 0, a: 0 };
  const mix = (/** @type {number} */ t, /** @type {number} */ u) => (t * top.a + u * under.a * (1 - top.a)) / a;
  return { r: mix(top.r, under.r), g: mix(top.g, under.g), b: mix(top.b, under.b), a };
}

/**
 * The colour a text sits on: the layers behind it, nearest first, composited until one is opaque.
 * @param {string[]} chain background colours of the element and its ancestors, nearest first @returns {Rgba | null} null when none is opaque, or a picture comes first (the marker "image")
 */
function effectiveBackground(chain) {
  /** @type {Rgba | null} */ let acc = null;
  for (const css of chain) {
    if (css === "image") return null; // a gradient or picture of a block lies here: the colour behind the text is not known
    const c = parseColor(css);
    if (!c || c.a <= 0) continue;
    acc = acc ? over(acc, c) : c; // the nearer layer is on top of the farther ones
    if (acc.a >= 0.999) return acc;
  }
  return null;
}

/** @param {Rgba} c @returns {number} relative luminance (WCAG 2) */
function luminance(c) {
  const lin = (/** @type {number} */ v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}

/** @param {Rgba} text @param {Rgba} background opaque @returns {number} contrast ratio from 1 to 21, the text first composited over the background */
function contrast(text, background) {
  const t = over(text, background);
  const a = luminance(t);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

module.exports = { parseColor, over, effectiveBackground, luminance, contrast };
