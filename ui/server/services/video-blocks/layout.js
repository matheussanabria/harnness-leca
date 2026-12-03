// @ts-check
"use strict";
/**
 * Layout of the blocks (EP-30.15): vertical slots inside the safe box, type floors and estimated text boxes.
 * The boxes are estimates (average glyph width, greedy wrap) used by the structural lint; the real-browser test
 * (video-blocks-layout.test.js) keeps them honest. Pure and deterministic.
 */
const { floorOf, safeBox } = require("../video-style-layout.service");

/** Slots are bands of the safe box, as fractions of its height. */
const SLOTS = {
  top: { from: 0, to: 0.28, align: "flex-start" },
  center: { from: 0.28, to: 0.72, align: "center" },
  bottom: { from: 0.72, to: 1, align: "flex-end" },
};
/** Average advance of a glyph, in em, per font role (bold weights included). */
const GLYPH_EM = { display: 0.5, body: 0.58, mono: 0.6 };
const FLOOR_KIND = { label: "absolute", body: "body", caption: "caption" };

/** Scale of the frame: the short side over 1080, so a 1920x1080 frame keeps 1080-wide type sizes. @param {any} ctx @returns {number} */
const unit = (ctx) => Math.min(ctx.size.w, ctx.size.h) / 1080;

/** @param {any} ctx @param {number} base px at 1080 wide @returns {number} */
const px = (ctx, base) => Math.round(base * unit(ctx));

/** @param {unknown} slot @param {string} fallback @returns {"top" | "center" | "bottom"} */
const slotName = (slot, fallback) => /** @type {any} */ (typeof slot === "string" && slot in SLOTS ? slot : fallback);

/**
 * Rectangle of a slot, in px of the frame.
 * @param {any} ctx @param {"top" | "center" | "bottom"} name
 */
function slotRect(ctx, name) {
  const s = safeBox(ctx.profile, ctx.size);
  const { from, to, align } = SLOTS[name];
  const top = Math.round(s.y0 + (s.y1 - s.y0) * from);
  const bottom = Math.round(s.y0 + (s.y1 - s.y0) * to);
  return { left: s.x0, top, width: s.x1 - s.x0, height: bottom - top, align };
}

/**
 * Font size for a text level, never below the profile floor.
 * @param {any} ctx @param {number} base px at 1080 wide @param {"label" | "body" | "caption"} kind @returns {number} px in the frame
 */
const fontPx = (ctx, base, kind) => px(ctx, Math.max(base, floorOf(ctx.profile)[/** @type {"absolute" | "body" | "caption"} */ (FLOOR_KIND[kind])]));

/**
 * Estimated box of a text.
 * @param {any} ctx
 * @param {{ pid: string, text: string, size: number, kind: "label" | "body" | "caption", family?: "display" | "body" | "mono", width: number, lh?: number, spacing?: number, padX?: number, padY?: number, gap?: number }} o
 *   size in frame px; width is the widest the text may be; spacing is letter-spacing in em; gap is the space above
 * @returns {{ pid: string, kind: string, fontPx: number, w: number, h: number, gap: number, text: string }}
 */
function textBox(ctx, o) {
  const cw = o.size * (GLYPH_EM[o.family || "display"] + (o.spacing || 0));
  const perLine = Math.max(1, Math.floor((o.width - 2 * (o.padX || 0)) / cw));
  let lines = 0;
  let widest = 0;
  for (const row of String(o.text).split("\n")) {
    let used = 0;
    let rowLines = 1;
    for (const word of row.split(/\s+/).filter(Boolean)) {
      const len = Math.min(word.length, perLine);
      const extra = Math.ceil(word.length / perLine) - 1;
      if (extra > 0) { rowLines += extra + (used ? 1 : 0); used = word.length - extra * perLine; widest = perLine; continue; }
      if (used && used + 1 + len > perLine) { rowLines++; used = len; } else used += used ? 1 + len : len;
      widest = Math.max(widest, used);
    }
    lines += rowLines;
  }
  const w = Math.min(o.width, Math.round(Math.max(widest, 1) * cw) + 2 * (o.padX || 0));
  const h = Math.round(lines * o.size * (o.lh || 1.2)) + 2 * (o.padY || 0);
  return { pid: o.pid, kind: o.kind, fontPx: Math.round(o.size / unit(ctx)), w, h, gap: o.gap || 0, text: o.text };
}

/**
 * Stacks estimated boxes inside a slot, centred horizontally, honouring the slot alignment.
 * @param {any} ctx @param {"top" | "center" | "bottom"} name
 * @param {ReturnType<typeof textBox>[]} items @param {number} [pad] vertical padding around the stack (a card)
 */
function place(ctx, name, items, pad = 0) {
  const r = slotRect(ctx, name);
  const total = items.reduce((n, b, i) => n + b.h + (i ? b.gap : 0), 0) + 2 * pad;
  const start = r.align === "flex-start" ? r.top : r.align === "flex-end" ? r.top + r.height - total : r.top + (r.height - total) / 2;
  let y = start + pad;
  return items.map((b, i) => {
    if (i) y += b.gap;
    const out = { pid: b.pid, kind: b.kind, fontPx: b.fontPx, text: b.text, x: Math.round(r.left + (r.width - b.w) / 2), y: Math.round(y), w: b.w, h: b.h };
    y += b.h;
    return out;
  });
}

module.exports = { SLOTS, px, slotName, slotRect, fontPx, textBox, place };
