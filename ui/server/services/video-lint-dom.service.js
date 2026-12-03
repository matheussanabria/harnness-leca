// @ts-check
"use strict";
/**
 * Lint of the rendered DOM of a video-scenes@2 screen (EP-30.17 F3b, rules L8 to L13 of the motion-design lint table,
 * measured in headless Chrome by video-lint-dom-collect.service.js). Pure over the samples, so the same samples always
 * give the same issues. Rules L1 to L7 are the structural lint (video-lint-structure.service.js), which works on estimates.
 *
 *   L8  text contrast against the colour behind it: 4.5, or 3 from 64 px   (error)    contrast_low; a text from 64 px between 2:1 and 3:1 is a
 *       warning (contrast_display_low): big display type stays legible there, below 2:1 it does not
 *   L9  text boxes of different blocks overlapping: more than 4% / 25%     (warning / error) text_overlap_dom, text_collision
 *       (a box is the line box shrunk 15% above and below, close to the ink; the line box alone reports touching lines)
 *   L10 text outside the frame, or cut by a clipping ancestor              (error)    text_outside_frame, text_clipped
 *   L11 area covered by drawn elements between 20% and 65% of the frame    (warning)  scene_empty, scene_crowded
 *   L12 more than 3 blocks moving at once, at the same 100 ms step         (warning)  too_many_moving
 *   L13 a text that is never visible during its scene                      (error)    text_never_visible
 *
 * "At rest" is the sample of the scene with the most visible texts (the latest one when several tie): the moment the scene is
 * most complete, so a late beat does not need to be guessed. Errors block the export; warnings are reported.
 */
const { parseColor, effectiveBackground, contrast } = require("./video-lint-dom-color.service");

const CONTRAST_MIN = 4.5;
const CONTRAST_LARGE_MIN = 3;
const CONTRAST_ILLEGIBLE = 2;
const INK_INSET = 0.15;
const LARGE_PX = 64;
const OVERLAP_WARN = 0.04;
const OVERLAP_ERROR = 0.25;
const EDGE_PX = 2;
const SEEN_MIN = 0.8;
const COVER_MIN = 0.2;
const COVER_MAX = 0.65;
const CELL_PX = 30;
const MOVING_MAX = 3;
const MOVE_PX = 1.5;
const MOVE_OPACITY = 0.03;
const VISIBLE_OPACITY = 0.3; // a label may be drawn dim on purpose; below this it cannot be read
const HIDDEN_BY_CLIP = 0.5; // less than this inside a clipping parent: hidden on purpose (a window of a rolling counter)

/** @typedef {{ path: string, code: string, message: string }} Issue */
/** @typedef {{ b: number, pid: string, text: string, x: number, y: number, w: number, h: number, fs: number, color: string, bg: string[], op: number, vis: boolean, seen: number }} Text */
/** @typedef {{ b: number, pid: string, rx: number, ry: number, w: number, h: number, x: number, y: number, own: number, op: number, clip: string, painted: boolean }} El */
/** @typedef {{ t: number, texts: Text[], els: El[] }} Snap */

/** @param {Text} x @returns {boolean} shown: drawn, not hidden, not behind a clipping window and opaque enough to read */
const shown = (x) => x.vis && x.op >= VISIBLE_OPACITY && x.seen >= HIDDEN_BY_CLIP;

/** @param {Snap[]} snaps @returns {Snap | null} the sample at rest */
function atRest(snaps) {
  let best = null;
  let most = -1;
  for (const s of snaps) {
    const n = s.texts.filter(shown).length;
    if (n >= most) { best = s; most = n; }
  }
  return best;
}

/** @param {{ x: number, y: number, w: number, h: number }} b @returns {{ x: number, y: number, w: number, h: number }} the box shrunk to about the ink */
const inked = (b) => ({ x: b.x, y: b.y + b.h * INK_INSET, w: b.w, h: b.h * (1 - 2 * INK_INSET) });

/** @param {{ x: number, y: number, w: number, h: number }} a @param {{ x: number, y: number, w: number, h: number }} b @returns {number} overlap as a share of the smaller box */
function overlapShare(a, b) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? (w * h) / Math.max(1, Math.min(a.w * a.h, b.w * b.h)) : 0;
}

/** @param {Text} x @returns {string} how the issue names the element */
const named = (x) => `${x.pid} "${x.text}"`;
/** @param {string} path @param {Text} x @returns {string} the path of the block of a text */
const blockPath = (path, x) => `${path}.blocks[${x.b}]`;
const hex = (/** @type {{ r: number, g: number, b: number }} */ c) => `#${[c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

/** @param {string} path @param {Text[]} texts @returns {Issue[]} */
function contrastIssues(path, texts) {
  /** @type {Issue[]} */ const out = [];
  for (const x of texts.filter(shown)) {
    const color = parseColor(x.color);
    const bg = effectiveBackground(x.bg);
    if (!color || !bg || color.a === 0) continue; // a transparent colour is a text filled by a background-clip, which the DOM cannot tell
    const fg = { ...color, a: color.a * Math.min(1, x.op) }; // a dim label is blended with what is behind it
    const ratio = contrast(fg, bg);
    const large = x.fs >= LARGE_PX;
    const need = large ? CONTRAST_LARGE_MIN : CONTRAST_MIN;
    if (ratio < need) out.push({ path: blockPath(path, x), code: large && ratio >= CONTRAST_ILLEGIBLE ? "contrast_display_low" : "contrast_low", message: `${named(x)} (${Math.round(x.fs)} px, ${hex(fg)} on ${hex(bg)}) has contrast ${ratio.toFixed(2)}:1, the minimum is ${need}:1` });
  }
  return out;
}

/** @param {string} path @param {Text[]} texts @returns {Issue[]} */
function overlapIssues(path, texts) {
  /** @type {Issue[]} */ const out = [];
  const list = texts.filter(shown);
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      if (list[i].b === list[j].b) continue;
      const share = overlapShare(inked(list[i]), inked(list[j]));
      if (share > OVERLAP_WARN) out.push({ path, code: share > OVERLAP_ERROR ? "text_collision" : "text_overlap_dom", message: `${named(list[i])} and ${named(list[j])} overlap by ${Math.round(share * 100)}% of the smaller box` });
    }
  }
  return out;
}

/** @param {string} path @param {Text[]} texts @param {{ w: number, h: number }} size @returns {Issue[]} */
function frameIssues(path, texts, size) {
  /** @type {Issue[]} */ const out = [];
  for (const x of texts.filter(shown)) {
    if (x.x < -EDGE_PX || x.y < -EDGE_PX || x.x + x.w > size.w + EDGE_PX || x.y + x.h > size.h + EDGE_PX) {
      out.push({ path: blockPath(path, x), code: "text_outside_frame", message: `${named(x)} spans x ${Math.round(x.x)}..${Math.round(x.x + x.w)}, y ${Math.round(x.y)}..${Math.round(x.y + x.h)} and leaves the ${size.w}x${size.h} frame` });
    } else if (x.seen < SEEN_MIN) out.push({ path: blockPath(path, x), code: "text_clipped", message: `${named(x)} is cut: only ${Math.round(x.seen * 100)}% of it is inside its clipping parent` });
  }
  return out;
}

/** @param {Snap} snap @param {{ w: number, h: number }} size @returns {number} share of the frame covered by drawn elements (texts, bars, cards, shapes) */
function coverage(snap, size) {
  const cols = Math.ceil(size.w / CELL_PX);
  const rows = Math.ceil(size.h / CELL_PX);
  const grid = new Uint8Array(cols * rows);
  /** @param {{ x: number, y: number, w: number, h: number }} b */
  const mark = (b) => {
    const x0 = Math.max(0, Math.floor(b.x / CELL_PX)); const x1 = Math.min(cols - 1, Math.floor((b.x + b.w) / CELL_PX));
    const y0 = Math.max(0, Math.floor(b.y / CELL_PX)); const y1 = Math.min(rows - 1, Math.floor((b.y + b.h) / CELL_PX));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) grid[y * cols + x] = 1;
  };
  for (const e of snap.els) if (e.painted && e.op >= 0.5 && e.w > 1 && e.h > 1) mark(e);
  for (const t of snap.texts) if (shown(t)) mark(t);
  return grid.reduce((n, v) => n + v, 0) / grid.length;
}

/** @param {Snap[]} snaps @returns {{ block: number, at: number } | null} the step with most blocks moving, when above the limit */
function busiest(snaps) {
  /** @type {{ block: number, at: number } | null} */ let worst = null;
  let most = MOVING_MAX;
  for (let k = 1; k < snaps.length; k++) {
    const before = new Map(snaps[k - 1].els.map((e) => [e.pid, e]));
    const moving = new Set();
    for (const e of snaps[k].els) {
      const p = before.get(e.pid);
      if (e.b < 0 || e.op < 0.02 && (!p || p.op < 0.02)) continue;
      const moved = !p || Math.abs(e.rx - p.rx) > MOVE_PX || Math.abs(e.ry - p.ry) > MOVE_PX || Math.abs(e.w - p.w) > MOVE_PX || Math.abs(e.h - p.h) > MOVE_PX || Math.abs(e.own - p.own) > MOVE_OPACITY || e.clip !== p.clip;
      if (moved) moving.add(e.b);
    }
    if (moving.size > most) { most = moving.size; worst = { block: moving.size, at: snaps[k].t }; }
  }
  return worst;
}

/** @param {string} path @param {Snap[]} snaps @returns {Issue[]} texts that never reach the visible state in the scene */
function neverVisible(path, snaps) {
  /** @type {Map<string, { text: Text, ok: boolean }>} */ const seen = new Map();
  for (const s of snaps) {
    for (const x of s.texts) {
      const key = `${x.pid}|${x.text}`;
      const prev = seen.get(key);
      seen.set(key, { text: x, ok: Boolean(prev && prev.ok) || shown(x) });
    }
  }
  return [...seen.values()].filter((v) => !v.ok).map((v) => ({ path: blockPath(path, v.text), code: "text_never_visible", message: `${named(v.text)} is never visible during the scene (hidden, transparent or zero size)` }));
}

/**
 * @param {{ size: { w: number, h: number }, scenes: { path: string, id: string, dur: number, snaps: Snap[] }[] }} input samples of collectVideoDom
 * @returns {{ errors: Issue[], warnings: Issue[] }}
 */
function lintDom({ size, scenes }) {
  /** @type {Issue[]} */ const errors = [];
  /** @type {Issue[]} */ const warnings = [];
  for (const scene of scenes) {
    const rest = atRest(scene.snaps);
    if (!rest) { errors.push({ path: scene.path, code: "scene_not_rendered", message: `the scene "${scene.id}" was not found in the rendered page` }); continue; }
    const frame = frameIssues(scene.path, rest.texts, size);
    const overlap = overlapIssues(scene.path, rest.texts);
    const contrastFound = contrastIssues(scene.path, rest.texts);
    errors.push(...contrastFound.filter((i) => i.code === "contrast_low"), ...frame, ...overlap.filter((i) => i.code === "text_collision"), ...neverVisible(scene.path, scene.snaps));
    warnings.push(...contrastFound.filter((i) => i.code === "contrast_display_low"), ...overlap.filter((i) => i.code === "text_overlap_dom"));
    const share = coverage(rest, size);
    if (share < COVER_MIN) warnings.push({ path: scene.path, code: "scene_empty", message: `drawn elements cover ${Math.round(share * 100)}% of the frame at rest, the guide is ${COVER_MIN * 100}% to ${COVER_MAX * 100}%: add a background element or a bigger focus` });
    else if (share > COVER_MAX) warnings.push({ path: scene.path, code: "scene_crowded", message: `drawn elements cover ${Math.round(share * 100)}% of the frame at rest, above ${COVER_MAX * 100}%` });
    const busy = busiest(scene.snaps);
    if (busy) warnings.push({ path: scene.path, code: "too_many_moving", message: `${busy.block} blocks move at the same time at ${busy.at} ms into the scene, the guide is ${MOVING_MAX}` });
  }
  return { errors, warnings };
}

module.exports = { lintDom, atRest, coverage };
