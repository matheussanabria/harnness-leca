// @ts-check
"use strict";
/**
 * Adapter video-scenes@1 -> video-scenes@2 (EP-30.17, contracts section 4). Pure; applied on read, never written over
 * the @1 file. Every upgraded scene keeps its blocks, props and duration, gets layout "legacy-bands", intent null and
 * the recipe "legacy", so the @2 compiler renders it with the built-in animation of the first blocks: the timeline is
 * byte for byte the one of the @1 compiler (tests/video-scenes-upgrade.test.js).
 * The focal block is the one the @1 compiler already treats as focal (kinetic-caption when it carries the scene).
 */
const { focalIndex } = require("./video-scenes-compile.service");
const { LEGACY } = require("./video-recipes");
const { LEGACY_LAYOUT } = require("./video-layouts");

/** Band each first-library block falls back to when props.slot is absent (video-blocks/*.js). */
const DEFAULT_BAND = Object.freeze({ "kinetic-caption": "bottom", "step-number": "top", chip: "top", "prompt-typewriter": "center", "cta-comment": "center" });
const BANDS = new Set(["top", "center", "bottom"]);

/** @param {any} block @param {boolean} focal @returns {object} */
function upgradeBlock(block, focal) {
  const props = block.props && typeof block.props === "object" ? block.props : undefined;
  const band = props && BANDS.has(props.slot) ? props.slot : /** @type {Record<string, string>} */ (DEFAULT_BAND)[block.type] || "center";
  const out = /** @type {Record<string, unknown>} */ ({ type: block.type, role: focal ? "focal" : "secondary", slot: band });
  if (block.type === "kinetic-caption") out.screen = 0;
  if (props !== undefined) out.props = props;
  return out;
}

/** @param {any} scene @returns {object} */
function upgradeScene(scene) {
  const blocks = Array.isArray(scene.blocks) ? scene.blocks : [];
  const focal = blocks.length ? focalIndex(blocks) : -1;
  /** @type {Record<string, unknown>} */
  const out = { id: scene.id, dur: scene.dur, intent: null, layout: LEGACY_LAYOUT, background: scene.background };
  if (scene.transition_in !== undefined) out.transition_in = scene.transition_in;
  out.blocks = blocks.map((/** @type {any} */ b, j) => upgradeBlock(b, j === focal));
  out.motion = { primary: LEGACY };
  if (Array.isArray(scene.sfx)) out.sfx = scene.sfx.map((/** @type {any} */ c) => ({ name: c.cue, at: c.t }));
  return out;
}

/**
 * @param {any} doc1 a video-scenes@1 document (a @2 document is returned as is)
 * @param {any} [script] the stored script (any schema); its hash binds the upgraded document to it
 * @returns {any} the @2 view of the document
 */
function upgradeScenes(doc1, script) {
  if (!doc1 || doc1.schema === "video-scenes@2") return doc1;
  /** @type {Record<string, unknown>} */
  const out = { schema: "video-scenes@2", title: doc1.title, format: doc1.format, fps: doc1.fps, style: doc1.style };
  if (script && typeof script.hash === "string") out.script_hash = script.hash;
  out.scenes = Array.isArray(doc1.scenes) ? doc1.scenes.map(upgradeScene) : [];
  return out;
}

module.exports = { upgradeScenes, DEFAULT_BAND };
