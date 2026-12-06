// @ts-check
"use strict";
/**
 * Flow engine of the layout templates (EP-30.17, motion design 4.2): stacks the used slots of a template from the top
 * of the text zone, in template order, and returns one rectangle per block. The text zone is the profile safe box with
 * a side margin of at least 72 px; a stack that passes the bottom of the zone is an error naming the slot.
 * Pure and deterministic.
 */
const { safeBox } = require("../video-style-layout.service");

const MIN_SIDE = 72;

/** @typedef {import("./templates").Template} Template */
/** @typedef {{ x: number, y: number, w: number, h: number }} Rect */

/**
 * Text zone of the frame: x from the larger of the safe side and 72 px, y from the safe top to the safe bottom.
 * @param {any} profile @param {{ w: number, h: number }} size @returns {{ x0: number, x1: number, y0: number, y1: number }}
 */
function textZone(profile, size) {
  const s = safeBox(profile, size);
  const side = Math.max(s.x0, MIN_SIDE, size.w - s.x1);
  return { x0: side, x1: size.w - side, y0: s.y0, y1: s.y1 };
}

/**
 * Width a block may use in a slot.
 * @param {Template} template @param {string} slot @param {{ x0: number, x1: number }} zone
 */
const slotWidth = (template, slot, zone) => Math.min(template.slots[slot].width || Infinity, zone.x1 - zone.x0);

/**
 * @param {Template} template
 * @param {{ slot: string, w: number, h: number }[]} items blocks with their measured size, in any order
 * @param {{ x0: number, x1: number, y0: number, y1: number }} zone
 * @returns {{ rects: Rect[], bottom: number, overflow: string | null }} rects in the order of `items`; overflow names the first slot that passes the zone
 */
function flow(template, items, zone) {
  const order = Object.keys(template.slots);
  /** @type {Rect[]} */
  const rects = new Array(items.length);
  let y = zone.y0;
  let rowTop = zone.y0;
  let rowBottom = zone.y0;
  /** @type {string | null} */
  let overflow = null;
  for (const name of order) {
    const spec = template.slots[name];
    items.forEach((item, i) => {
      if (item.slot !== name) return;
      const top = spec.row ? rowTop : y + (spec.gap || 0);
      const width = zone.x1 - zone.x0;
      const x = spec.align === "right" ? zone.x1 - item.w : spec.align === "center" ? zone.x0 + Math.round((width - item.w) / 2) : zone.x0;
      rects[i] = { x, y: top, w: item.w, h: item.h };
      if (!spec.row) { rowTop = top; rowBottom = top + item.h; } else rowBottom = Math.max(rowBottom, top + item.h);
      y = rowBottom;
      if (!overflow && y > zone.y1 + 8) overflow = name;
    });
  }
  // EP-30.21: a centred template shares the free height above and below the stack
  const shift = template.valign === "center" && !overflow ? Math.max(0, Math.floor((zone.y1 - y) / 2)) : 0;
  for (const rect of rects) if (rect) rect.y += shift;
  return { rects, bottom: y + shift, overflow };
}

module.exports = { textZone, slotWidth, flow, MIN_SIDE };
