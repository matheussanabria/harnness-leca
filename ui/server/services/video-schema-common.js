// @ts-check
"use strict";
/**
 * Pure helpers shared by the video-edit@1 and captions@1 validators (ADR-021, EP-27.01).
 * No I/O. Every problem is `{ path, code, message }`, the same shape as motion@1.
 */

/** @typedef {{ path: string, code: string, message: string }} Issue */

const ID_RE = /^[\w-]{1,64}$/;
const MAX_PATH_LENGTH = 260;
// Text that ends up in a render page is never markup, declarations or control characters.
const UNSAFE_TEXT_RE = /[<>{};\\\u0000-\u001f\u007f]/;

/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** @param {unknown} value */
const isUint = (value) => typeof value === "number" && Number.isInteger(value) && value >= 0;

/**
 * Rejects keys outside the allow list: unknown keys are errors, never silently dropped.
 * @param {Issue[]} errors @param {Record<string, unknown>} obj @param {string[]} allowed @param {string} at
 */
function checkKeys(errors, obj, allowed, at) {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) {
      errors.push({ path: at ? `${at}.${key}` : key, code: "unknown_key", message: `key "${key}" is not allowed here` });
    }
  }
}

/**
 * A path relative to the video folder: no absolute path, drive letter, backslash, empty segment or "..".
 * @param {Issue[]} errors @param {unknown} value @param {string} at @param {string[]} extensions lowercase, with dot
 * @returns {boolean} true when valid
 */
function checkRelPath(errors, value, at, extensions) {
  /** @param {string} message */
  const bad = (message) => { errors.push({ path: at, code: "invalid_path", message }); return false; };
  if (typeof value !== "string" || !value) return bad("path must be a non-empty string");
  if (value.length > MAX_PATH_LENGTH) return bad(`path is longer than ${MAX_PATH_LENGTH} characters`);
  if (value.includes("\u0000") || value.includes("\\")) return bad("path must use forward slashes and no control characters");
  if (value.startsWith("/") || /^[a-zA-Z]:/.test(value)) return bad("path must be relative to the video folder");
  const segments = value.split("/");
  if (segments.some((s) => s === "" || s === "." || s === "..")) return bad("path must not contain empty, \".\" or \"..\" segments");
  const dot = value.lastIndexOf(".");
  const ext = dot > 0 ? value.slice(dot).toLowerCase() : "";
  if (!extensions.includes(ext)) return bad(`path extension must be one of ${extensions.join(", ")}`);
  return true;
}

/**
 * @param {Issue[]} errors @param {unknown} value @param {string} at @param {number} max
 * @returns {boolean}
 */
function checkSize(errors, value, at, max = 3840) {
  const okSide = (/** @type {unknown} */ v) => isUint(v) && /** @type {number} */ (v) >= 16 && /** @type {number} */ (v) <= max;
  if (!isObject(value) || !okSide(value.w) || !okSide(value.h)) {
    errors.push({ path: at, code: "invalid_size", message: `size must be { w, h } with integers between 16 and ${max}` });
    return false;
  }
  return true;
}

module.exports = { isObject, isUint, checkKeys, checkRelPath, checkSize, ID_RE, UNSAFE_TEXT_RE };
