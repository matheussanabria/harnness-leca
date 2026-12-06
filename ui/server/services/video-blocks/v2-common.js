// @ts-check
"use strict";
/**
 * Shared helpers of the video-scenes@2 blocks (EP-30.17). A v2 block is laid out by a template slot and moved by
 * recipes: it does not choose its own position or its entry. Its module exports
 *   text      "screen" (text from the approved script line), "label" (short free label or screen) or "none"
 *   entries   entry recipes it supports; natural(props) the one it uses when the scene does not choose
 *   actions   primary actions it can perform (count-up, cursor-click, type-chars)
 *   measure(input) -> { w, h }          size it needs in its slot
 *   render(input)  -> { html, boxes, units, beats, ... }   see video-scenes-compile-v2.service.js
 * input = { text, props, role, entry, slot, w, rect, prefix, ctx: { profile, background, colors, size }, moments }
 */
const { esc, BlockError } = require("./common");
const { rgba } = require("../video-recipes/emphasis");

/** CSS of each face. Italic display and mono 800 are loaded by the v2 font URL (video-style-profiles fontsCssUrl). */
const FACES = Object.freeze({
  sans: { role: "body", weight: 800, style: "normal", generic: "sans-serif", spacing: "-0.02em" },
  "sans-flat": { role: "body", weight: 800, style: "normal", generic: "sans-serif", spacing: "0em" },
  body: { role: "body", weight: 500, style: "normal", generic: "sans-serif", spacing: "0em" },
  display: { role: "display", weight: 700, style: "normal", generic: "serif", spacing: "-0.03em" },
  italic: { role: "display", weight: 700, style: "italic", generic: "serif", spacing: "-0.01em" },
  mono: { role: "mono", weight: 500, style: "normal", generic: "monospace", spacing: "0em" },
  "mono-bold": { role: "mono", weight: 800, style: "normal", generic: "monospace", spacing: "0em" },
});
/** FontAwesome icons a block may show (props.icon is checked against this list, never put in the page as given). */
const ICONS = Object.freeze({
  "wand-magic-sparkles": "fa-solid", "arrow-up": "fa-solid", "arrow-right": "fa-solid", "hand-pointer": "fa-solid", check: "fa-solid",
  "mobile-screen-button": "fa-solid", comment: "fa-regular", bolt: "fa-solid", star: "fa-solid", play: "fa-solid", clock: "fa-regular",
  "circle-check": "fa-solid", "film": "fa-solid", heart: "fa-solid", "paper-plane": "fa-solid",
  "arrow-down": "fa-solid", "cube": "fa-solid", "bullseye": "fa-solid", "users": "fa-solid", "user": "fa-solid", "user-pen": "fa-solid", "folder": "fa-solid", "folder-open": "fa-solid", "folder-tree": "fa-solid", "file-lines": "fa-solid", "file-code": "fa-solid", "gears": "fa-solid", "coins": "fa-solid", "robot": "fa-solid", "magnifying-glass": "fa-solid", "link": "fa-solid", "lock-open": "fa-solid", "keyboard": "fa-solid", "feather": "fa-solid", "tag": "fa-solid", "book-open": "fa-solid", "code": "fa-solid", "eye": "fa-solid", "vial": "fa-solid", "triangle-exclamation": "fa-solid", "rotate": "fa-solid", "envelope": "fa-solid", "chart-column": "fa-solid", "images": "fa-solid", "circle-user": "fa-solid",
});
const MAX_LABEL = 24;

/** @param {any} ctx @param {keyof typeof FACES} face @returns {string} CSS declarations of a face */
function faceCss(ctx, face) {
  const f = FACES[face];
  return `font-family:'${esc(ctx.profile.fonts[f.role].family)}',${f.generic};font-weight:${f.weight};font-style:${f.style};letter-spacing:${f.spacing};`;
}

/** @param {string} name @param {string} [style] @returns {string} an allowlisted FontAwesome icon, or "" */
function icon(name, style = "") {
  const set = Object.prototype.hasOwnProperty.call(ICONS, name) ? /** @type {Record<string, string>} */ (ICONS)[name] : "";
  return set ? `<i class="${set} fa-${name}" style="${style}"></i>` : "";
}

/** @param {Record<string, any>} props @param {string} name @returns {string} the icon name, checked */
function iconProp(props, name = "icon") {
  const v = props[name];
  if (v === undefined) return "";
  if (typeof v !== "string" || !Object.prototype.hasOwnProperty.call(ICONS, v)) throw new BlockError(`props.${name}`, "icon_unknown", `icon must be one of: ${Object.keys(ICONS).join(", ")}`);
  return v;
}

/** @param {Record<string, any>} props @param {string} name @param {string} dflt @param {number} [max] @returns {string} a short label */
function label(props, name, dflt, max = MAX_LABEL) {
  const v = props[name];
  if (v === undefined) return dflt;
  if (typeof v !== "string" || !v.trim() || v.length > max) throw new BlockError(`props.${name}`, "label_invalid", `${name} must be a label of 1 to ${max} characters`);
  return v.trim();
}

/** @param {Record<string, any>} props @param {string} name @param {number} min @param {number} max @param {number} dflt @returns {number} */
function int(props, name, min, max, dflt) {
  const v = props[name];
  if (v === undefined) return dflt;
  if (!Number.isInteger(v) || v < min || v > max) throw new BlockError(`props.${name}`, "prop_invalid", `${name} must be an integer from ${min} to ${max}`);
  return v;
}

/** @param {string} a @param {string} b @param {number} t @returns {string} hex mix of two hex colours */
function mix(a, b, t) {
  const ch = (/** @type {string} */ h, /** @type {number} */ i) => parseInt(h.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(ch(a, i) * (1 - t) + ch(b, i) * t).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

/** Dark surface of the palette for cards: the darkest background, lifted a little when the scene is already dark. @param {any} ctx */
function cardTone(ctx) {
  const dark = ctx.profile.backgrounds["bg-a"];
  const onDark = ctx.background === "bg-a";
  return { color: onDark ? mix(dark.color, dark.text, 0.07) : dark.color, text: dark.text, accent: dark.accent, border: onDark ? rgba(dark.text, 0.28) : "transparent" };
}

/** @param {{ x: number, y: number, w: number, h: number }} r @returns {string} absolute position CSS */
const at = (r) => `position:absolute;left:${Math.round(r.x)}px;top:${Math.round(r.y)}px;width:${Math.round(r.w)}px;height:${Math.round(r.h)}px;`;

/** Pointer (FontAwesome hand) used by demo blocks; its tip is 38 px right and 6 px down of the box corner. @param {any} ctx @param {string} pid */
function pointer(ctx, pid) {
  const ink = ctx.profile.backgrounds["bg-a"];
  return `<div data-pid="${pid}" style="position:absolute;left:0;top:0;font-size:110px;line-height:1;color:${ink.color};text-shadow:0 0 3px ${ink.text},0 0 3px ${ink.text},0 0 3px ${ink.text},0 6px 18px rgba(0,0,0,.35);opacity:0;">${icon("hand-pointer")}</div>`;
}
/** @param {number[]} p tip position @returns {number[]} the box corner that puts the pointer tip at p */
const tip = (p) => [p[0] - 38, p[1] - 6];

module.exports = { FACES, ICONS, MAX_LABEL, faceCss, icon, iconProp, label, int, mix, cardTone, at, pointer, tip, esc, BlockError, rgba };
