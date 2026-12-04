// @ts-check
"use strict";
/**
 * Shared helpers for the animated blocks of videos created from scenes (EP-30.03, ADR-023).
 * A block is a pure function: (props, ctx) -> { html, tracks, minDuration }. No clock, no randomness: the same
 * input always gives the same output, so a compiled video is reproducible.
 *
 * ctx = { profile, background, t0, dur, prefix, size: { w, h } }
 *   profile     validated style profile (video-style-profiles.service)
 *   background  token of the scene (bg-a, bg-b, bg-c)
 *   t0, dur     start and length of the scene on the video timeline, in ms
 *   prefix      unique data-pid prefix of the block, chosen by the compiler (for example "s1b0")
 *   size        frame size in px (motion@1 `size`)
 *   role        "focal" or "secondary" (default secondary): the strongest element of the scene and its hold amplitude
 *   exit        false when the scene ends in a cut or is the last one: the block then skips its short exit (EP-30.15)
 */

const { px, slotName, slotRect, fontPx, textBox, place } = require("./layout");
const { presenceTrack } = require("./presence");

const MAX_TEXT = 120;
const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const PID_RE = /^[a-z][a-z0-9-]{0,23}$/;
const GENERIC = { display: "serif", body: "sans-serif", mono: "monospace" };

class BlockError extends Error {
  /** @param {string} path @param {string} code @param {string} message */
  constructor(path, code, message) {
    super(message);
    this.name = "BlockError";
    this.path = path;
    this.code = code;
  }
}

/** @param {unknown} s @returns {string} text safe for an HTML text node or a quoted attribute */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => /** @type {Record<string, string>} */ ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** @param {any} ctx */
function checkCtx(ctx) {
  const ok = ctx && ctx.profile && ctx.profile.backgrounds && ctx.profile.backgrounds[ctx.background]
    && Number.isInteger(ctx.t0) && ctx.t0 >= 0 && Number.isInteger(ctx.dur) && ctx.dur > 0
    && typeof ctx.prefix === "string" && PID_RE.test(ctx.prefix) && ctx.size && ctx.size.w > 0 && ctx.size.h > 0;
  if (!ok) throw new BlockError("ctx", "ctx_invalid", "block context needs profile, background token, t0, dur, prefix and size");
}

/** @param {any} ctx @returns {{ color: string, text: string, accent: string }} colours of the scene background */
function sceneColors(ctx) {
  return colors(ctx.profile.backgrounds[ctx.background]);
}

/** Dark card on a light or warm scene; the next background when the scene is already the card's own. @param {any} ctx */
function cardColors(ctx) {
  const token = ctx.background === "bg-a" ? "bg-b" : "bg-a";
  return colors(ctx.profile.backgrounds[token]);
}

/** @param {{ color: string, text: string, accent: string }} bg */
function colors(bg) {
  for (const key of ["color", "text", "accent"]) {
    if (!HEX_RE.test(/** @type {any} */ (bg)[key])) throw new BlockError("profile", "profile_invalid", `profile colour ${key} is not a hex value`);
  }
  return bg;
}

/** @param {any} ctx @param {"display" | "body" | "mono"} role @returns {string} CSS font-family value */
const font = (ctx, role) => `'${esc(ctx.profile.fonts[role].family)}', ${GENERIC[role]}`;

/** @param {any} ctx @param {number} ms offset inside the scene @returns {number} absolute time, kept inside the scene */
const at = (ctx, ms) => ctx.t0 + Math.max(0, Math.min(ctx.dur, Math.round(ms)));

/**
 * Builds a motion@1 track, dropping keys that would not be strictly increasing after clamping to the scene.
 * @param {string} target @param {{ t: number, props: Record<string, unknown>, ease?: string }[]} keys
 */
function track(target, keys) {
  /** @type {typeof keys} */
  const out = [];
  for (const k of keys) if (!out.length || k.t > out[out.length - 1].t) out.push(k);
  return { target, keys: out };
}

/**
 * Places a block inside a vertical slot of the safe box without touching the animated element's own transform.
 * `data-role` tells the structural lint which element is the focal one of the scene (ctx.role).
 * @param {any} ctx @param {unknown} slot @param {string} fallback @param {string} inner
 */
function inSlot(ctx, slot, fallback, inner) {
  const r = slotRect(ctx, slotName(slot, fallback));
  const role = ctx.role === "focal" ? "focal" : "secondary";
  return `<div data-pid="${ctx.prefix}" data-role="${role}" style="position:absolute;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;display:flex;flex-direction:column;justify-content:${r.align};align-items:center;">${inner}</div>`;
}

/** @param {any} ctx @param {unknown} slot @param {string} fallback @returns {number} width of the slot in px of the frame */
const slotWidth = (ctx, slot, fallback) => slotRect(ctx, slotName(slot, fallback)).width;

/**
 * Final step of a block: slot html, the block tracks plus its presence track (hold and exit) and the estimated boxes.
 * @param {any} ctx @param {Record<string, any>} props @param {string} fallback default slot
 * @param {string} inner @param {{ tracks: object[], items: ReturnType<typeof textBox>[], minDuration: number, pad?: number }} o
 */
function compose(ctx, props, fallback, inner, o) {
  const name = slotName(props.slot, fallback);
  return {
    html: inSlot(ctx, props.slot, fallback, inner),
    tracks: [...o.tracks, presenceTrack(ctx, name)],
    boxes: place(ctx, name, o.items, o.pad || 0),
    minDuration: o.minDuration,
  };
}

/** @param {Record<string, any>} props @param {string} name @param {number} [max] @returns {string} */
function reqText(props, name, max = MAX_TEXT) {
  const v = props[name];
  if (typeof v !== "string" || !v.trim()) throw new BlockError(`props.${name}`, "prop_required", `${name} is required text`);
  if (v.length > max) throw new BlockError(`props.${name}`, "prop_too_long", `${name} is longer than ${max} characters`);
  return v.trim();
}

/** @param {Record<string, any>} props @param {string} name @param {number} max @param {string} fallback @returns {string} */
function optText(props, name, max, fallback) {
  return props[name] === undefined ? fallback : reqText(props, name, max);
}

/** @param {Record<string, any>} props @param {string} name @param {number} maxItems @param {number} maxLen @returns {string[]} */
function textList(props, name, maxItems, maxLen) {
  const v = props[name];
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.length > maxItems || v.some((x) => typeof x !== "string" || !x.trim() || x.length > maxLen)) {
    throw new BlockError(`props.${name}`, "prop_invalid", `${name} must be a list of up to ${maxItems} texts of up to ${maxLen} characters`);
  }
  return v.map((x) => x.trim());
}

module.exports = { BlockError, esc, checkCtx, px, sceneColors, cardColors, font, at, track, inSlot, compose, slotWidth, fontPx, textBox, reqText, optText, textList, MAX_TEXT };
