// @ts-check
"use strict";
/**
 * Compiler of video-scenes@2 (EP-30.17): one Atelier screen (html with data-pid) plus a motion@1 timeline, like the @1
 * compiler, with templates, recipes and the motion grammar. Scenes upgraded from @1 (recipe "legacy") are rendered by
 * the first-library blocks exactly as the @1 compiler does, so an upgraded @1 document gives the same bytes.
 * The track budget is counted per scene and the error names the first scene that passes it. Pure and deterministic.
 */
const { validateScenesV2, isLegacy } = require("./video-scenes-schema-v2.service");
const { getProfile, tokensOf, fontsCssUrl } = require("./video-style-profiles.service");
const { renderBlock, BlockError } = require("./video-blocks");
const { lintStructure } = require("./video-lint-structure.service");
const { validateMotion, extractPids, MAX_TRACKS } = require("./motion-schema.service");
const { FRAMES, visibilityTrack, MAX_MOTION_BYTES } = require("./video-scenes-compile.service");
const { createTimeline } = require("./video-recipes/timeline");
const { rootTrack, flashTrack, OVERLAP } = require("./video-recipes/scene");
const { composeScene } = require("./video-scenes-scene-v2.service");

/** @typedef {{ path: string, code: string, message: string }} Issue */
const REPEAT_RUN = 3;
const DEFAULT_WORD_MS = 330;

/** @param {any} scene @param {any} line @returns {number} the scene duration: dur, or reading time of its line when absent */
function durationOf(scene, line) {
  if (Number.isInteger(scene.dur)) return scene.dur;
  const words = line ? String(line.narration || "").split(/\s+/).filter(Boolean).length : 6;
  return Math.min(10000, Math.max(2000, Math.ceil((900 + words * DEFAULT_WORD_MS) / 100) * 100));
}

/**
 * Legacy scene: the @1 block rendering, unchanged (same prefix, role, exit and visibility track).
 * @param {any} scene @param {number} i @param {any} doc @param {any} profile @param {{ w: number, h: number }} size @param {number} start @param {number} dur
 */
function legacyScene(scene, i, doc, profile, size, start, dur) {
  const bg = profile.backgrounds[scene.background];
  const tracks = [];
  /** @type {Issue[]} */ const errors = [];
  /** @type {Issue[]} */ const warnings = [];
  const vis = visibilityTrack(i, doc.scenes.length, start, start + dur);
  if (vis) tracks.push(vis);
  const next = doc.scenes[i + 1];
  const exit = Boolean(next) && next.transition_in !== "cut";
  const lint = { path: `scenes[${i}]`, dur, blocks: /** @type {any[]} */ ([]) };
  const html = scene.blocks.map((/** @type {any} */ b, j) => {
    const role = b.role === "focal" ? "focal" : "secondary";
    try {
      const out = renderBlock({ type: b.type, props: b.props }, { profile, background: scene.background, t0: start, dur, prefix: `s${i}b${j}`, size, role, exit });
      lint.blocks.push({ type: b.type, role, boxes: out.boxes });
      if (!out.fits) warnings.push({ path: `scenes[${i}].blocks[${j}]`, code: "block_does_not_fit", message: `block "${b.type}" needs ${out.minDuration} ms to finish, the scene has ${dur} ms` });
      tracks.push(...out.tracks);
      return out.html;
    } catch (err) {
      if (!(err instanceof BlockError)) throw err;
      errors.push({ path: `scenes[${i}].blocks[${j}].${/** @type {any} */ (err).path}`, code: /** @type {any} */ (err).code, message: err.message });
      return "";
    }
  }).join("");
  return { html: `<div data-pid="sc${i}" style="position:absolute;left:0;top:0;width:${size.w}px;height:${size.h}px;overflow:hidden;background:${bg.color};color:${bg.text};${i ? "opacity:0;" : ""}">${html}</div>`, tracks, errors, warnings, lint };
}

/**
 * @param {unknown} doc a video-scenes@2 document
 * @param {{ script?: any, profile?: any }} [opts] script: the approved script read as @2 (texts by screen index); profile override (tests)
 * @returns {{ ok: boolean, errors: Issue[], warnings: Issue[], html?: string, motion?: object, stats?: any }}
 */
function compileScenesV2(doc, opts = {}) {
  const d = /** @type {any} */ (doc);
  const profile = opts.profile || getProfile(d && typeof d.style === "string" ? d.style : "");
  if (!profile) return { ok: false, errors: [{ path: "style", code: "profile_unknown", message: `style profile "${d && d.style}" does not exist` }], warnings: [] };
  const valid = validateScenesV2(doc, { tokens: tokensOf(profile), script: opts.script });
  if (!valid.ok) return { ok: false, errors: valid.errors, warnings: [] };

  const size = FRAMES[/** @type {keyof typeof FRAMES} */ (d.format)];
  const lines = opts.script ? opts.script.lines || [] : [];
  const durs = d.scenes.map((/** @type {any} */ s) => durationOf(s, lines.find((/** @type {any} */ l) => l.id === s.id)));
  const total = durs.reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0);
  const tl = createTimeline({ duration: total });
  /** @type {Issue[]} */ const errors = [];
  /** @type {Issue[]} */ const warnings = [];
  /** @type {string[]} */ const sceneHtml = [];
  /** @type {string[]} */ const flashes = [];
  /** @type {number[]} */ const perScene = [];
  /** @type {any[]} */ const lintScenes = [];
  /** @type {string[]} */ const primaries = [];
  /** @type {({ focal: number, secondary: number[] } | undefined)[]} */ const entries = [];
  let t0 = 0;
  d.scenes.forEach((/** @type {any} */ scene, i) => {
    const before = tl.size();
    const dur = durs[i];
    const next = d.scenes[i + 1] || null;
    if (isLegacy(scene)) {
      const out = legacyScene(scene, i, d, profile, size, t0, dur);
      for (const track of out.tracks) for (const k of track.keys) tl.key(track.target, k.t, k.props, k.ease);
      errors.push(...out.errors); warnings.push(...out.warnings); lintScenes.push(out.lint); sceneHtml.push(out.html); primaries.push("legacy");
    } else {
      const nextTransition = next ? next.transition_in || "cut" : null;
      const root = rootTrack({ target: `sc${i}`, start: t0, end: t0 + dur, first: i === 0, transitionIn: scene.transition_in || "cut", nextTransition: next && !isLegacy(next) ? nextTransition : next ? "cut" : null, width: size.w, exit: scene.motion && scene.motion.exit });
      if (root.keys.length) for (const k of root.keys) tl.key(root.target, k.t, k.props, k.ease);
      if (i > 0 && scene.transition_in === "flash-cut") {
        const flash = flashTrack(`sc${i}-flash`, t0);
        for (const k of flash.keys) tl.key(flash.target, k.t, k.props, k.ease);
        flashes.push(`<div data-pid="sc${i}-flash" style="position:absolute;left:0;top:0;width:${size.w}px;height:${size.h}px;background:${profile.backgrounds["bg-a"].accent};opacity:0;"></div>`);
      }
      const overlap = nextTransition ? /** @type {Record<string, number>} */ (OVERLAP)[nextTransition] : 0;
      const line = lines.find((/** @type {any} */ l) => l.id === scene.id) || null;
      const out = composeScene({ scene: { ...scene, dur }, i, line, profile, size, tl, start: t0, overlap });
      errors.push(...out.errors); warnings.push(...out.warnings);
      if (out.lint) lintScenes.push(out.lint);
      sceneHtml.push(out.html); primaries.push(out.primary); entries[i] = out.entries;
    }
    perScene.push(tl.size() - before);
    t0 += dur;
  });
  if (errors.length) return { ok: false, errors, warnings };

  primaries.forEach((p, i) => {
    if (p !== "legacy" && i >= REPEAT_RUN - 1 && primaries.slice(i - REPEAT_RUN + 1, i + 1).every((x) => x === p)) warnings.push({ path: `scenes[${i}].motion.primary`, code: "primary_repeated", message: `"${p}" is the primary recipe of ${REPEAT_RUN} scenes in a row; vary it` });
  });
  const lint = lintStructure({ profile, size, scenes: lintScenes });
  warnings.push(...lint.warnings);
  if (lint.errors.length) return { ok: false, errors: lint.errors, warnings };
  const tracks = tl.tracks();
  if (tracks.length > MAX_TRACKS) {
    let running = 0;
    const over = perScene.findIndex((n) => (running += n) > MAX_TRACKS);
    const counts = perScene.map((n, i) => `scene ${i} (${d.scenes[i].id}): ${n}`).join(", ");
    return { ok: false, warnings, errors: [{ path: `scenes[${over}]`, code: "track_budget", message: `the video needs ${tracks.length} tracks, the limit is ${MAX_TRACKS}; scene ${over} ("${d.scenes[over].id}") is the first to pass it (${counts})` }] };
  }
  const allLegacy = d.scenes.every(isLegacy);
  const fonts = allLegacy ? fontsCssUrl(profile) : fontsCssUrl(profile, { italic: true, weights: { mono: [500, 800] } });
  const html = `<link rel="stylesheet" href="${fonts}">`
    + `<style>html,body{margin:0;padding:0}${allLegacy ? "" : ".vs2 *{box-sizing:border-box}"}</style>`
    + `<div data-pid="vroot" style="position:relative;width:${size.w}px;height:${size.h}px;overflow:hidden;">${sceneHtml.join("")}${flashes.join("")}</div>`;
  const motion = { schema: "motion@1", duration: t0, fps: d.fps, loop: false, size, tracks };
  const bytes = Buffer.byteLength(JSON.stringify(motion, null, 2) + "\n", "utf8");
  if (bytes > MAX_MOTION_BYTES) return { ok: false, warnings, errors: [{ path: "scenes", code: "timeline_too_large", message: `the timeline is ${bytes} bytes, the limit is ${MAX_MOTION_BYTES}; shorten texts or remove blocks` }] };
  const check = validateMotion(motion, { pids: [...extractPids(html)] });
  if (!check.ok) return { ok: false, warnings, errors: check.errors.map((e) => ({ path: `motion.${e.path}`, code: e.code, message: e.message })) };
  const usage = Object.fromEntries([...tl.usage].map(([r, set]) => [r, set.size]));
  return { ok: true, errors: [], warnings: [...warnings, ...check.warnings], html, motion, stats: { scenes: d.scenes.length, tracks: tracks.length, bytes, duration: t0, perScene, entries, recipes: usage } };
}

module.exports = { compileScenesV2, durationOf };
