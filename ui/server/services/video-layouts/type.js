// @ts-check
"use strict";
/**
 * Type measurement of the layout engine (EP-30.17, motion design 4.3): estimated glyph widths per face, the size that
 * fits a text in a width, and a greedy line wrap that keeps short words off the end of a line (pt-BR "o", "e", "em").
 * Estimates are deliberately wide, so a line laid out here never overflows in the browser. Pure.
 */
const { floorOf } = require("../video-style-layout.service");

/** Average advance in em per face (bold weights included), rounded up from measured renders of the F3 prototype. */
const EM = Object.freeze({ sans: 0.6, body: 0.56, display: 0.58, italic: 0.6, mono: 0.6 });
const FLOOR_KIND = Object.freeze({ label: "absolute", body: "body", caption: "caption", title: "body", hero: "body" });

/** @param {string} text @param {number} size px @param {keyof typeof EM} face @param {number} [spacing] letter-spacing in em @returns {number} estimated width in px */
const textWidth = (text, size, face, spacing = 0) => Math.ceil(text.length * size * (EM[face] + spacing));

/** Fraunces italic advance in em by glyph: an average is too rough for one line that fills the frame. @param {string} ch */
const italicEm = (ch) => (/[ .,'!:;ijlI]/.test(ch) ? 0.3 : /[mwMW]/.test(ch) ? 0.9 : /[frt]/.test(ch) ? 0.5 : /[A-Z0-9]/.test(ch) ? 0.75 : ch === "s" ? 0.55 : 0.62);
/** @param {string} text @param {number} size @returns {number} estimated width in px of a display italic line */
const italicWidth = (text, size) => Math.ceil([...text].reduce((n, ch) => n + italicEm(ch), 0) * size);
/** @param {string} text @param {number} width @param {number[]} range [min, max] @returns {number} largest italic size that fits one line */
function fitItalic(text, width, range) {
  for (let s = range[1]; s > range[0]; s -= 2) if (italicWidth(text, s) <= width) return s;
  return range[0];
}

/**
 * Largest size from max down to min (step 2 px) at which the text fits on one line; min when nothing fits.
 * @param {string} text @param {keyof typeof EM} face @param {number} width @param {number[]} range [min, max]
 */
function fitSize(text, face, width, range) {
  for (let s = range[1]; s > range[0]; s -= 2) if (textWidth(text, s, face) <= width) return s;
  return range[0];
}

/**
 * Greedy wrap into lines of at most `width` px; a word of up to 2 letters never ends a line when the next line has room.
 * @param {string} text @param {number} size @param {keyof typeof EM} face @param {number} width
 * @param {{ shortWords?: boolean }} [opts] shortWords false keeps plain greedy wrapping (typed text, like a real input)
 * @returns {string[]}
 */
function wrap(text, size, face, width, opts = {}) {
  const max = Math.max(1, Math.floor(width / (size * EM[face])));
  /** @type {string[][]} */
  const lines = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const line = lines[lines.length - 1];
    if (line && [...line, word].join(" ").length <= max) line.push(word);
    else lines.push([word]);
  }
  for (let i = 0; opts.shortWords !== false && i < lines.length - 1; i++) {
    const tail = lines[i][lines[i].length - 1];
    if (lines[i].length > 1 && tail.length <= 2 && [tail, ...lines[i + 1]].join(" ").length <= max) lines[i + 1].unshift(/** @type {string} */ (lines[i].pop()));
  }
  return lines.map((l) => l.join(" "));
}

/**
 * Size and lines of a multi-line title: the largest size in range whose wrap needs at most maxLines lines.
 * @param {string} text @param {keyof typeof EM} face @param {number} width @param {number[]} range @param {number} maxLines
 * @returns {{ size: number, lines: string[] }}
 */
function fitLines(text, face, width, range, maxLines) {
  for (let s = range[1]; s >= range[0]; s -= 2) {
    const lines = wrap(text, s, face, width);
    if (lines.length <= maxLines) return { size: s, lines };
  }
  return { size: range[0], lines: wrap(text, range[0], face, width) };
}

/**
 * A size never below the profile floor of its kind.
 * @param {any} profile @param {number} size @param {keyof typeof FLOOR_KIND} kind @returns {number}
 */
function floored(profile, size, kind) {
  const floor = floorOf(profile)[/** @type {"absolute" | "body" | "caption"} */ (FLOOR_KIND[kind])];
  return Math.max(size, floor);
}

/**
 * Estimated text box for the structural lint, in px of the frame.
 * @param {string} pid @param {string} text @param {"label" | "body" | "caption"} kind @param {number} size
 * @param {{ x: number, y: number, w: number, h: number }} r
 */
const box = (pid, text, kind, size, r) => ({ pid, kind, fontPx: Math.round(size), text, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) });

module.exports = { EM, italicWidth, fitItalic, textWidth, fitSize, wrap, fitLines, floored, box };
