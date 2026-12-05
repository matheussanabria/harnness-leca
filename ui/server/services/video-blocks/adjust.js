// @ts-check
"use strict";
/**
 * Manual adjustment of one block (EP-30.23, phase B of the video Atelier): `block.adjust` = { align, dy, scale, font },
 * all optional, applied after the template laid the block out. Pure. Free x/y placement is not part of it: the
 * template keeps centring by real width and the camera keeps working.
 *   align  "start" | "center" | "end" inside the text zone
 *   dy     vertical shift in px of the 1080-wide frame, -200 to 200
 *   scale  0.8 to 1.3 around the centre of the block; the block must still fit the text zone
 *   font   "serif" | "sans" | "mono"; only blocks that have a face choice take it (headline, label-line, pill)
 */
const ALIGNS = Object.freeze(["start", "center", "end"]);
const FONTS = Object.freeze(["serif", "sans", "mono"]);
const DY = Object.freeze({ min: -200, max: 200 });
const SCALE = Object.freeze({ min: 0.8, max: 1.3 });
const KEYS = new Set(["align", "dy", "scale", "font"]);

/** The props each block reads to pick its face, by block type and wanted font (null: not supported). */
const FACE = Object.freeze({
  headline: { serif: { style: "serif" }, sans: { style: "sans" }, mono: null },
  "label-line": { serif: { font: "body" }, sans: { font: "sans" }, mono: { font: "mono" } },
  pill: { serif: null, sans: { font: "sans" }, mono: { font: "mono" } },
});

/** @param {string} type @param {string} font @returns {Record<string, string> | null} props that give the block this font */
function fontProps(type, font) {
  const faces = /** @type {Record<string, any>} */ (FACE)[type];
  return faces && Object.prototype.hasOwnProperty.call(faces, font) ? faces[font] : null;
}

/**
 * @param {{ path: string, code: string, message: string }[]} errors @param {unknown} adj @param {string} at path of the adjust @param {string} type block type
 */
function checkAdjust(errors, adj, at, type) {
  const add = (/** @type {string} */ path, /** @type {string} */ code, /** @type {string} */ message) => void errors.push({ path, code, message });
  if (adj === undefined) return;
  if (adj === null || typeof adj !== "object" || Array.isArray(adj)) return add(at, "adjust_invalid", "adjust must be an object");
  const a = /** @type {Record<string, any>} */ (adj);
  for (const key of Object.keys(a)) if (!KEYS.has(key)) add(`${at}.${key}`, "adjust_key_unknown", "adjust has align, dy, scale and font");
  if (a.align !== undefined && !ALIGNS.includes(a.align)) add(`${at}.align`, "adjust_align_invalid", `align must be one of: ${ALIGNS.join(", ")}`);
  if (a.dy !== undefined && !(Number.isInteger(a.dy) && a.dy >= DY.min && a.dy <= DY.max)) add(`${at}.dy`, "adjust_dy_invalid", `dy must be an integer from ${DY.min} to ${DY.max}`);
  if (a.scale !== undefined && !(typeof a.scale === "number" && a.scale >= SCALE.min && a.scale <= SCALE.max)) add(`${at}.scale`, "adjust_scale_invalid", `scale must be from ${SCALE.min} to ${SCALE.max}`);
  if (a.font !== undefined) {
    if (!FONTS.includes(a.font)) add(`${at}.font`, "adjust_font_invalid", `font must be one of: ${FONTS.join(", ")}`);
    else if (!fontProps(type, a.font)) add(`${at}.font`, "adjust_font_unsupported", `a ${type} block does not take the ${a.font} font`);
  }
}

/**
 * @param {{ x: number, y: number, w: number, h: number }} rect the slot rectangle of the block
 * @param {any} adj @param {{ x0: number, x1: number }} zone
 * @returns {{ x: number, y: number, w: number, h: number }} the rectangle after align and dy
 */
function adjustRect(rect, adj, zone) {
  const x = adj.align === "start" ? zone.x0 : adj.align === "end" ? zone.x1 - rect.w : adj.align === "center" ? zone.x0 + Math.round((zone.x1 - zone.x0 - rect.w) / 2) : rect.x;
  return { ...rect, x, y: rect.y + (adj.dy || 0) };
}

/**
 * Scales the html and the lint boxes of a block around the centre of its rectangle.
 * @param {string} html @param {any[]} boxes @param {{ x: number, y: number, w: number, h: number }} rect @param {number} scale
 * @returns {{ html: string, boxes: any[] }}
 */
function scaleAround(html, boxes, rect, scale) {
  if (!scale || scale === 1) return { html, boxes };
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const grow = (/** @type {number} */ v, /** @type {number} */ c) => Math.round(c + (v - c) * scale);
  return {
    html: `<div style="position:absolute;inset:0;transform-origin:${cx}px ${cy}px;transform:scale(${scale});">${html}</div>`,
    boxes: boxes.map((b) => ({ ...b, x: grow(b.x, cx), y: grow(b.y, cy), w: Math.round(b.w * scale), h: Math.round(b.h * scale), ...(b.size ? { size: Math.round(b.size * scale) } : {}) })),
  };
}

module.exports = { checkAdjust, adjustRect, scaleAround, fontProps, ALIGNS, FONTS, DY, SCALE };
