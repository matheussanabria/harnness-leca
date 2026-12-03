// @ts-check
"use strict";
/**
 * Compiler: video-scenes@1 -> one Atelier screen (HTML with data-pid) plus a motion@1 timeline (ADR-023, EP-30.04).
 * Pure and deterministic: the same document and profile always give the same bytes. The Atelier player, history and
 * export (EP-24) then work on the result without change.
 */
const { validateScenes } = require("./video-scenes-schema.service");
const { getProfile, tokensOf, fontsCssUrl } = require("./video-style-profiles.service");
const { renderBlock, BlockError } = require("./video-blocks");
const { lintStructure } = require("./video-lint-structure.service");
const { validateMotion, extractPids, MAX_TRACKS } = require("./motion-schema.service");

const FRAMES = { "9:16": { w: 1080, h: 1920 }, "1:1": { w: 1080, h: 1080 }, "16:9": { w: 1920, h: 1080 } };
const MAX_MOTION_BYTES = 64 * 1024; // motion store cap (motion-store.service.js)

/** @typedef {{ path: string, code: string, message: string }} Issue */

/** The block that carries a scene: first in this list wins (the one with the strongest motion and most text). */
const FOCAL_ORDER = ["cta-comment", "prompt-typewriter", "kinetic-caption", "chip", "step-number"];

/** @param {{ type: string }[]} blocks @returns {number} index of the focal block of a scene */
function focalIndex(blocks) {
  const rank = blocks.map((b) => { const r = FOCAL_ORDER.indexOf(b.type); return r < 0 ? FOCAL_ORDER.length : r; });
  return rank.indexOf(Math.min(...rank));
}

/**
 * Scene visibility: a hard cut. Each scene is shown from its start to its end and hidden otherwise, with step-end
 * easing so no in-between frame exists. The first scene needs no leading keys and the last no trailing ones.
 * @param {number} i @param {number} count @param {number} start @param {number} end
 */
function visibilityTrack(i, count, start, end) {
  /** @type {{ t: number, props: Record<string, unknown>, ease?: string }[]} */
  const keys = [];
  if (i > 0) keys.push({ t: start - 1, props: { opacity: 0 } }, { t: start, props: { opacity: 1 }, ease: "step-end" });
  if (i < count - 1) keys.push({ t: end - 1, props: { opacity: 1 } }, { t: end, props: { opacity: 0 }, ease: "step-end" });
  return keys.length ? { target: `sc${i}`, keys } : null;
}

/**
 * @param {unknown} doc a video-scenes@1 document
 * @param {{ profile?: any }} [opts] profile override (tests); by default the preset named by `doc.style`
 * @returns {{ ok: boolean, errors: Issue[], warnings: Issue[], html?: string, motion?: object, stats?: { scenes: number, tracks: number, bytes: number, duration: number, needs: number[] } }}
 */
function compileScenes(doc, opts = {}) {
  const d = /** @type {any} */ (doc);
  const profile = opts.profile || getProfile(d && typeof d.style === "string" ? d.style : "");
  if (!profile) return { ok: false, errors: [{ path: "style", code: "profile_unknown", message: `style profile "${d && d.style}" does not exist` }], warnings: [] };
  const valid = validateScenes(doc, { tokens: tokensOf(profile) });
  if (!valid.ok) return { ok: false, errors: valid.errors, warnings: [] };

  const size = FRAMES[/** @type {keyof typeof FRAMES} */ (d.format)];
  /** @type {Issue[]} */ const errors = [];
  /** @type {Issue[]} */ const warnings = [];
  /** @type {object[]} */ const tracks = [];
  /** @type {string[]} */ const sceneHtml = [];
  /** @type {number[]} */ const perScene = [];
  /** @type {any[]} */ const lintScenes = [];
  /** @type {number[]} */ const needs = []; // ms each scene needs for its blocks to finish (EP-30.08 uses it to size scenes)
  let t0 = 0;

  d.scenes.forEach((/** @type {any} */ scene, i) => {
    const bg = profile.backgrounds[scene.background];
    const start = t0;
    const end = t0 + scene.dur;
    const before = tracks.length;
    const vis = visibilityTrack(i, d.scenes.length, start, end);
    if (vis) tracks.push(vis);
    let need = 0;
    const focal = focalIndex(scene.blocks);
    const next = d.scenes[i + 1];
    const exit = Boolean(next) && next.transition_in !== "cut"; // a cut at the end of the scene is the event: no exit then
    const lint = { path: `scenes[${i}]`, dur: scene.dur, blocks: /** @type {any[]} */ ([]) };
    lintScenes.push(lint);
    const blocks = scene.blocks.map((/** @type {any} */ block, j) => {
      try {
        const out = renderBlock(block, { profile, background: scene.background, t0: start, dur: scene.dur, prefix: `s${i}b${j}`, size, role: j === focal ? "focal" : "secondary", exit });
        lint.blocks.push({ type: block.type, role: j === focal ? "focal" : "secondary", boxes: out.boxes });
        if (!out.fits) warnings.push({ path: `scenes[${i}].blocks[${j}]`, code: "block_does_not_fit", message: `block "${block.type}" needs ${out.minDuration} ms to finish, the scene has ${scene.dur} ms` });
        need = Math.max(need, out.minDuration);
        tracks.push(...out.tracks);
        return out.html;
      } catch (err) {
        if (!(err instanceof BlockError)) throw err;
        errors.push({ path: `scenes[${i}].blocks[${j}].${err.path}`, code: err.code, message: err.message });
        return "";
      }
    });
    needs.push(need);
    perScene.push(tracks.length - before);
    sceneHtml.push(`<div data-pid="sc${i}" style="position:absolute;left:0;top:0;width:${size.w}px;height:${size.h}px;overflow:hidden;background:${bg.color};color:${bg.text};${i ? "opacity:0;" : ""}">${blocks.join("")}</div>`);
    t0 = end;
  });
  if (errors.length) return { ok: false, errors, warnings };

  const lint = lintStructure({ profile, size, scenes: lintScenes });
  warnings.push(...lint.warnings);
  if (lint.errors.length) return { ok: false, errors: lint.errors, warnings };

  if (tracks.length > MAX_TRACKS) {
    let running = 0;
    const over = perScene.findIndex((n) => (running += n) > MAX_TRACKS);
    const counts = perScene.map((n, i) => `scene ${i}: ${n}`).join(", ");
    return { ok: false, warnings, errors: [{ path: `scenes[${over}]`, code: "track_budget", message: `the video needs ${tracks.length} tracks, the limit is ${MAX_TRACKS}; scene ${over} is the first to pass it (${counts})` }] };
  }

  const html = `<link rel="stylesheet" href="${fontsCssUrl(profile)}">`
    + "<style>html,body{margin:0;padding:0}</style>" // the frame starts at 0,0: the default body margin showed as a light strip (EP-30.06)
    + `<div data-pid="vroot" style="position:relative;width:${size.w}px;height:${size.h}px;overflow:hidden;">${sceneHtml.join("")}</div>`;
  const motion = { schema: "motion@1", duration: t0, fps: d.fps, loop: false, size, tracks };
  const bytes = Buffer.byteLength(JSON.stringify(motion, null, 2) + "\n", "utf8");
  if (bytes > MAX_MOTION_BYTES) {
    return { ok: false, warnings, errors: [{ path: "scenes", code: "timeline_too_large", message: `the timeline is ${bytes} bytes, the limit is ${MAX_MOTION_BYTES}; shorten texts or remove blocks` }] };
  }
  const check = validateMotion(motion, { pids: [...extractPids(html)] });
  if (!check.ok) return { ok: false, warnings, errors: check.errors.map((e) => ({ path: `motion.${e.path}`, code: e.code, message: e.message })) };
  return { ok: true, errors: [], warnings: [...warnings, ...check.warnings], html, motion, stats: { scenes: d.scenes.length, tracks: tracks.length, bytes, duration: t0, needs } };
}

module.exports = { compileScenes, FRAMES, focalIndex, visibilityTrack, MAX_MOTION_BYTES };
