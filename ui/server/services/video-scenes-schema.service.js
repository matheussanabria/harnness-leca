// @ts-check
"use strict";
/**
 * Pure validator for the video-scenes@1 format (ADR-023, EP-30.01).
 * A video is a list of scenes; HTML and motion@1 are generated from it (EP-30.04).
 * No I/O. Style tokens are checked against a profile only when the caller passes one (EP-30.02).
 */

const SCHEMA = "video-scenes@1";
const FORMATS = new Set(["9:16", "1:1", "16:9"]);
const FPS = new Set([24, 30, 60]);
const MAX_SCENES = 40;
const MIN_SCENE_MS = 1000;
const MAX_SCENE_MS = 10000;
const MAX_TOTAL_MS = 60000; // motion@1 ceiling (ADR-018)
const MAX_BLOCKS = 6;
const MAX_SFX = 20;
const MAX_TEXT = 120;
const MAX_LIST = 8;
const MAX_WORD_TIMES = 30; // one start time per word of a 120-character caption (EP-30.08)
const MAX_BYTES = 64 * 1024;
/** Block types of the first library (EP-30.03). Later batches extend this set. */
const BLOCK_TYPES = new Set(["kinetic-caption", "step-number", "chip", "prompt-typewriter", "cta-comment"]);
const TRANSITIONS = new Set(["cut"]);
const ID_RE = /^[a-z0-9][a-z0-9-]{0,31}$/;
const TOKEN_RE = /^[a-z][a-z0-9-]{0,23}$/;
const KEY_RE = /^[a-zA-Z][a-zA-Z0-9]{0,31}$/;
// Texts are plain text: no markup, no link, no script, no CSS resource.
const UNSAFE_TEXT_RE = /[<>]|https?:|javascript:|data:|url\s*\(|@import|\bon\w+\s*=/i;

/** @typedef {{ path: string, code: string, message: string }} Issue */

/** @param {unknown} v */
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} v @param {number} min @param {number} max */
const isIntIn = (v, min, max) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

/** @param {Issue[]} errors @param {string} path @param {string} code @param {string} message */
function add(errors, path, code, message) {
  errors.push({ path, code, message });
}

/** @param {unknown} text @param {number} [max] length limit, the scene text limit unless a narration passes its own @returns {{ code: string, message: string } | null} why the text is not allowed, or null */
function plainTextProblem(text, max = MAX_TEXT) {
  if (typeof text !== "string" || !text.trim()) return { code: "text_required", message: "text must be a non-empty string" };
  if (text.length > max) return { code: "text_too_long", message: `text is longer than ${max} characters` };
  if (UNSAFE_TEXT_RE.test(text)) return { code: "text_unsafe", message: "text must be plain text: no markup, link or script" };
  return null;
}

/** @param {Issue[]} errors @param {string} path @param {unknown} text */
function checkText(errors, path, text) {
  const problem = plainTextProblem(text);
  if (problem) add(errors, path, problem.code, problem.message);
}

/** @param {Issue[]} errors @param {string} path @param {unknown} value */
function checkPropValue(errors, path, value, maxList = MAX_LIST) {
  if (typeof value === "string") return checkText(errors, path, value);
  if (typeof value === "number") return void (Number.isFinite(value) || add(errors, path, "invalid_value", "number is not finite"));
  if (typeof value === "boolean") return;
  if (Array.isArray(value)) {
    if (value.length > maxList) return add(errors, path, "list_too_long", `list has more than ${maxList} items`);
    value.forEach((item, i) => {
      if (typeof item === "string") checkText(errors, `${path}[${i}]`, item);
      else if (typeof item !== "number" || !Number.isFinite(item)) add(errors, `${path}[${i}]`, "invalid_value", "list items must be text or numbers");
    });
    return;
  }
  add(errors, path, "invalid_value", "value must be text, number, boolean or a short list");
}

/** @param {Issue[]} errors @param {unknown} block @param {string} at */
function checkBlock(errors, block, at) {
  if (!isObject(block)) return add(errors, at, "block_invalid", "block must be an object");
  const b = /** @type {Record<string, unknown>} */ (block);
  if (typeof b.type !== "string" || !BLOCK_TYPES.has(b.type)) {
    add(errors, `${at}.type`, "block_type_unknown", `block type must be one of: ${[...BLOCK_TYPES].join(", ")}`);
  }
  if (b.props === undefined) return;
  if (!isObject(b.props)) return add(errors, `${at}.props`, "props_invalid", "props must be an object");
  for (const [key, value] of Object.entries(/** @type {Record<string, unknown>} */ (b.props))) {
    if (!KEY_RE.test(key)) add(errors, `${at}.props.${key}`, "prop_name_invalid", "prop name must be letters and digits");
    else checkPropValue(errors, `${at}.props.${key}`, value, key === "wordTimes" ? MAX_WORD_TIMES : MAX_LIST);
  }
}

/** @param {Issue[]} errors @param {unknown} sfx @param {number} dur @param {string} at */
function checkSfx(errors, sfx, dur, at) {
  if (sfx === undefined) return;
  if (!Array.isArray(sfx) || sfx.length > MAX_SFX) return add(errors, at, "sfx_invalid", `sfx must be a list of at most ${MAX_SFX} cues`);
  sfx.forEach((cue, i) => {
    const p = `${at}[${i}]`;
    if (!isObject(cue)) return add(errors, p, "sfx_invalid", "cue must be an object");
    const c = /** @type {Record<string, unknown>} */ (cue);
    if (!isIntIn(c.t, 0, dur)) add(errors, `${p}.t`, "sfx_time_invalid", `t must be an integer from 0 to the scene duration (${dur} ms)`);
    if (typeof c.cue !== "string" || !TOKEN_RE.test(c.cue)) add(errors, `${p}.cue`, "sfx_cue_invalid", "cue must be a short lowercase name");
  });
}

/** @param {Issue[]} errors @param {unknown} scene @param {number} i @param {Set<string>} seen @param {Set<string> | null} tokens */
function checkScene(errors, scene, i, seen, tokens) {
  const at = `scenes[${i}]`;
  if (!isObject(scene)) return add(errors, at, "scene_invalid", "scene must be an object");
  const s = /** @type {Record<string, unknown>} */ (scene);
  if (typeof s.id !== "string" || !ID_RE.test(s.id)) add(errors, `${at}.id`, "scene_id_invalid", "id must be lowercase letters, digits and dashes");
  else if (seen.has(s.id)) add(errors, `${at}.id`, "scene_id_duplicate", `scene id "${s.id}" is used twice`);
  else seen.add(s.id);
  const durOk = isIntIn(s.dur, MIN_SCENE_MS, MAX_SCENE_MS);
  if (!durOk) add(errors, `${at}.dur`, "scene_dur_invalid", `dur must be an integer from ${MIN_SCENE_MS} to ${MAX_SCENE_MS} ms`);
  if (typeof s.background !== "string" || !TOKEN_RE.test(s.background)) add(errors, `${at}.background`, "background_invalid", "background must be a style token name");
  else if (tokens && !tokens.has(s.background)) add(errors, `${at}.background`, "background_unknown", `style token "${s.background}" does not exist in the profile`);
  if (s.transition_in !== undefined && (typeof s.transition_in !== "string" || !TRANSITIONS.has(s.transition_in))) {
    add(errors, `${at}.transition_in`, "transition_unknown", `transition_in must be one of: ${[...TRANSITIONS].join(", ")}`);
  }
  if (!Array.isArray(s.blocks) || s.blocks.length < 1 || s.blocks.length > MAX_BLOCKS) {
    add(errors, `${at}.blocks`, "blocks_invalid", `blocks must be a list of 1 to ${MAX_BLOCKS}`);
  } else s.blocks.forEach((b, j) => checkBlock(errors, b, `${at}.blocks[${j}]`));
  checkSfx(errors, s.sfx, durOk ? /** @type {number} */ (s.dur) : MAX_SCENE_MS, `${at}.sfx`);
}

/**
 * @param {unknown} doc
 * @param {{ tokens?: Iterable<string> }} [opts] style tokens of the profile; omit to skip the token check
 * @returns {{ ok: boolean, errors: Issue[], totalDuration: number }}
 */
function validateScenes(doc, opts = {}) {
  /** @type {Issue[]} */
  const errors = [];
  if (!isObject(doc)) return { ok: false, errors: [{ path: "", code: "doc_invalid", message: "document must be an object" }], totalDuration: 0 };
  const d = /** @type {Record<string, unknown>} */ (doc);
  if (d.schema !== SCHEMA) add(errors, "schema", "schema_mismatch", `schema must be "${SCHEMA}"`);
  if (typeof d.title !== "string" || !d.title.trim() || d.title.length > MAX_TEXT) add(errors, "title", "title_invalid", `title must be 1 to ${MAX_TEXT} characters`);
  else if (UNSAFE_TEXT_RE.test(d.title)) add(errors, "title", "text_unsafe", "title must be plain text");
  if (typeof d.format !== "string" || !FORMATS.has(d.format)) add(errors, "format", "format_invalid", `format must be one of: ${[...FORMATS].join(", ")}`);
  if (typeof d.fps !== "number" || !FPS.has(d.fps)) add(errors, "fps", "fps_invalid", "fps must be 24, 30 or 60");
  if (typeof d.style !== "string" || !TOKEN_RE.test(d.style)) add(errors, "style", "style_invalid", "style must be a profile id");
  const tokens = opts.tokens ? new Set(opts.tokens) : null;
  let total = 0;
  if (!Array.isArray(d.scenes) || d.scenes.length < 1 || d.scenes.length > MAX_SCENES) {
    add(errors, "scenes", "scenes_invalid", `scenes must be a list of 1 to ${MAX_SCENES}`);
  } else {
    const seen = new Set();
    d.scenes.forEach((s, i) => {
      checkScene(errors, s, i, seen, tokens);
      if (isObject(s) && isIntIn(/** @type {Record<string, unknown>} */ (s).dur, MIN_SCENE_MS, MAX_SCENE_MS)) total += /** @type {number} */ (/** @type {Record<string, unknown>} */ (s).dur);
    });
    if (total > MAX_TOTAL_MS) add(errors, "scenes", "total_too_long", `total duration is ${total} ms, above the ${MAX_TOTAL_MS} ms limit`);
  }
  if (JSON.stringify(doc).length > MAX_BYTES) add(errors, "", "doc_too_large", `document is larger than ${MAX_BYTES} bytes`);
  return { ok: errors.length === 0, errors, totalDuration: total };
}

module.exports = { validateScenes, plainTextProblem, SCHEMA, BLOCK_TYPES, MAX_SCENES, MAX_TOTAL_MS, MIN_SCENE_MS, MAX_SCENE_MS };
