// @ts-check
"use strict";
/**
 * Layout tokens of a style profile: type floors and safe area (EP-30.15, Motion 2.0 F1).
 * Pure helpers shared by the profile validator, the blocks and the structural lint.
 *
 * `type.floorPx` (optional): smallest font size in px at 1080 wide, { absolute, body, caption }.
 * `safeArea`: either the legacy fractions { top, bottom, left, right } (0 to 0.25 of the frame) or the px form
 * { top, bottom, side } measured at 1080x1920 (scaled by the short side of other frames) (the Reels interface covers the top and the bottom of the frame).
 */

/** Floors used when the profile does not declare `type.floorPx`: the editorial decision D1. */
const DEFAULT_FLOOR = Object.freeze({ absolute: 44, body: 56, caption: 64 });
const SAFE_PX_LIMITS = { top: 400, bottom: 800, side: 160 };
// Caps keep the px form usable on other formats: 1:1 and 16:9 have no Reels interface to dodge.
const SAFE_CAPS = { top: 0.14, bottom: 0.25, side: 0.07 };

/** @typedef {{ path: string, code: string, message: string }} Issue */
/** @typedef {{ x0: number, x1: number, y0: number, y1: number }} Box edges in px of the frame */

/** @param {unknown} v */
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** @param {any} profile @returns {{ absolute: number, body: number, caption: number }} the floors in force */
function floorOf(profile) {
  const f = profile && profile.type && profile.type.floorPx;
  return isObject(f) ? { ...DEFAULT_FLOOR, ...f } : { ...DEFAULT_FLOOR };
}

/** @param {unknown} safe @returns {boolean} true for the px form */
const isPxSafeArea = (safe) => isObject(safe) && /** @type {any} */ (safe).side !== undefined;

/**
 * Safe box for text, in px of the frame.
 * @param {any} profile @param {{ w: number, h: number }} size @returns {Box}
 */
function safeBox(profile, size) {
  const a = profile.safeArea;
  if (!isPxSafeArea(a)) return { x0: size.w * a.left, x1: size.w * (1 - a.right), y0: size.h * a.top, y1: size.h * (1 - a.bottom) };
  const k = Math.min(size.w, size.h) / 1080;
  const side = Math.min(a.side * k, size.w * SAFE_CAPS.side);
  return {
    x0: Math.round(side), x1: Math.round(size.w - side),
    y0: Math.round(Math.min(a.top * k, size.h * SAFE_CAPS.top)),
    y1: Math.round(size.h - Math.min(a.bottom * k, size.h * SAFE_CAPS.bottom)),
  };
}

/** @param {Issue[]} errors @param {unknown} type @param {unknown} scale validates `type.floorPx` and ties `textScale` to it */
function checkFloor(errors, type, scale) {
  if (type === undefined) return;
  const floor = isObject(type) ? /** @type {any} */ (type).floorPx : undefined;
  if (floor === undefined) return;
  const f = /** @type {Record<string, any>} */ (isObject(floor) ? floor : {});
  const ok = ["absolute", "body", "caption"].every((k) => Number.isInteger(f[k]) && f[k] >= 16 && f[k] <= 200)
    && f.absolute <= f.body && f.body <= f.caption;
  if (!ok) {
    errors.push({ path: "type.floorPx", code: "floor_invalid", message: "floorPx needs integers absolute <= body <= caption, from 16 to 200 (px at 1080 wide)" });
    return;
  }
  const s = /** @type {Record<string, any>} */ (isObject(scale) ? scale : {});
  const tie = /** @type {[string, number, string][]} */ ([["small", f.body, "body"], ["medium", f.caption, "caption"]]);
  for (const [level, min, name] of tie) {
    if (Number.isInteger(s[level]) && s[level] < min) {
      errors.push({ path: `textScale.${level}`, code: "below_floor", message: `textScale.${level} is ${s[level]} px, below the ${name} floor of ${min} px` });
    }
  }
}

/** @param {Issue[]} errors @param {unknown} safe validates `safeArea` in either form */
function checkSafeArea(errors, safe) {
  const a = /** @type {Record<string, any>} */ (isObject(safe) ? safe : {});
  if (isPxSafeArea(safe)) {
    for (const side of /** @type {("top" | "bottom" | "side")[]} */ (["top", "bottom", "side"])) {
      if (!Number.isInteger(a[side]) || a[side] < 0 || a[side] > SAFE_PX_LIMITS[side]) {
        errors.push({ path: `safeArea.${side}`, code: "safe_area_invalid", message: `safe area ${side} must be an integer from 0 to ${SAFE_PX_LIMITS[side]} (px at 1080x1920)` });
      }
    }
    return;
  }
  for (const side of ["top", "bottom", "left", "right"]) {
    if (typeof a[side] !== "number" || !(a[side] >= 0 && a[side] <= 0.25)) {
      errors.push({ path: `safeArea.${side}`, code: "safe_area_invalid", message: "safe area side must be a fraction from 0 to 0.25" });
    }
  }
}

module.exports = { DEFAULT_FLOOR, floorOf, safeBox, checkFloor, checkSafeArea, isPxSafeArea };
