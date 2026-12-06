// @ts-check
"use strict";
/**
 * Pure validator for video-scenes@2 (EP-30.17, contract in docs/features/video-do-zero/motion-2/motion-2-contracts.md
 * section 3). A scene says what it means (intent), which template lays it out (layout), what each block is (role,
 * slot) and where its text comes from (screen: an index into the approved script line); motion names recipes and is
 * optional. Visible text never comes free in a block, except short labels of role "label" (up to 24 characters).
 * Scenes upgraded from v1 (layout legacy-bands, primary recipe legacy) are checked by the v1 rules. Errors name the path.
 */
const { validateScenes, plainTextProblem, MIN_SCENE_MS, MAX_SCENE_MS, MAX_TOTAL_MS } = require("./video-scenes-schema.service");
const { INTENTS, ROLES } = require("./video-script-v2.service");
const { blockV2 } = require("./video-blocks");
const { checkAdjust } = require("./video-blocks/adjust");
const { getLayout, layoutNames, LEGACY_LAYOUT, TEMPLATE_FORMATS } = require("./video-layouts");
const { LEGACY, TRANSITIONS, HOLDS, EXITS, isEntry, primaryNames } = require("./video-recipes");
const { MOMENTS } = require("./video-recipes/grammar");
const { durationOf } = require("./video-scenes-duration.service");

const SCHEMA = "video-scenes@2";
const MAX_SCENES = 40;
const MAX_BLOCKS = 8; // the structural lint warns above 4 (one idea per scene); 8 fits a quantify scene of the benchmark
const MAX_SFX = 20;
const MAX_LABEL = 24;
const MAX_BYTES = 64 * 1024;
const HASH_RE = /^[0-9a-f]{12}$/;
const ID_RE = /^[a-z0-9][a-z0-9-]{0,31}$/;
const TOKEN_RE = /^[a-z][a-z0-9-]{0,23}$/;
const KEY_RE = /^[a-zA-Z][a-zA-Z0-9]{0,31}$/;
const ANCHOR_RE = /^(focal-in|secondary-in:[0-5]|word:\d{1,2})$/;
const MOTION_KEYS = new Set(["primary", "secondary", "hold", "exit"]);

/** @typedef {{ path: string, code: string, message: string }} Issue */

/** @param {unknown} v */
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** @param {Issue[]} list @param {string} path @param {string} code @param {string} message */
const add = (list, path, code, message) => void list.push({ path, code, message });

/** @param {any} scene @returns {boolean} the scene came from the v1 adapter and keeps the built-in block animation */
const isLegacy = (scene) => isObject(scene) && isObject(scene.motion) && scene.motion.primary === LEGACY;

/** @param {Issue[]} errors @param {string} at @param {unknown} value a prop value: short label, number, boolean or short list */
function checkPropValue(errors, at, value) {
  if (typeof value === "number") return void (Number.isFinite(value) || add(errors, at, "invalid_value", "number is not finite"));
  if (typeof value === "boolean") return;
  if (typeof value === "string") {
    const p = plainTextProblem(value, MAX_LABEL);
    if (p) add(errors, at, p.code, `${p.message} (block props hold labels; visible text comes from screen)`);
    return;
  }
  if (Array.isArray(value) && value.length <= 8) return value.forEach((v, i) => (typeof v === "string" || typeof v === "number" ? checkPropValue(errors, `${at}[${i}]`, v) : add(errors, `${at}[${i}]`, "invalid_value", "list items must be labels or numbers")));
  add(errors, at, "invalid_value", "value must be a label, number, boolean or a list of up to 8");
}

/** @param {Issue[]} errors @param {any} b @param {string} at @param {any} layout @param {any} line the approved script line, or null */
function checkBlock(errors, b, at, layout, line) {
  if (!isObject(b)) return add(errors, at, "block_invalid", "block must be an object");
  const impl = typeof b.type === "string" ? blockV2(b.type) : null;
  if (!impl) return add(errors, `${at}.type`, "block_type_unknown", "unknown block type for video-scenes@2");
  if (!ROLES.includes(b.role)) add(errors, `${at}.role`, "role_invalid", `role must be one of: ${ROLES.join(", ")}`);
  if (layout && !Object.prototype.hasOwnProperty.call(layout.slots, b.slot)) add(errors, `${at}.slot`, "slot_unknown", `slot must be one of the template: ${Object.keys(layout.slots).join(", ")}`);
  const props = b.props === undefined ? {} : b.props;
  if (!isObject(props)) return add(errors, `${at}.props`, "props_invalid", "props must be an object");
  const freeLabel = impl.text === "label" && b.role === "label" && props.text !== undefined;
  if (impl.text === "none" && b.screen !== undefined) add(errors, `${at}.screen`, "screen_not_allowed", `a ${b.type} block shows no script text`);
  if (impl.text !== "none" && !freeLabel) {
    if (!Number.isInteger(b.screen) || b.screen < 0) add(errors, `${at}.screen`, "screen_required", "the text comes from the approved script: screen is the index of the screen text of the line");
    else if (line && !line.screen[b.screen]) add(errors, `${at}.screen`, "screen_unknown", `the approved line "${line.id}" has ${line.screen.length} screen texts`);
  }
  checkAdjust(errors, b.adjust, `${at}.adjust`, b.type);
  for (const [key, value] of Object.entries(props)) {
    const p = `${at}.props.${key}`;
    if (!KEY_RE.test(key)) add(errors, p, "prop_name_invalid", "prop name must be letters and digits");
    else if (key === "text" && !(impl.text === "label" && b.role === "label")) add(errors, p, "free_text", "visible text comes from the approved script (screen); only a block with role label may carry props.text");
    else if (key === "after" && !MOMENTS.includes(/** @type {string} */ (value))) add(errors, p, "moment_unknown", `after must be one of: ${MOMENTS.join(", ")}`);
    else checkPropValue(errors, p, value);
  }
}

/** @param {Issue[]} errors @param {unknown} motion @param {string} at */
function checkMotion(errors, motion, at) {
  if (motion === undefined) return;
  if (!isObject(motion)) return add(errors, at, "motion_invalid", "motion must be an object of recipe names");
  const m = /** @type {Record<string, any>} */ (motion);
  for (const key of Object.keys(m)) if (!MOTION_KEYS.has(key)) add(errors, `${at}.${key}`, "motion_key_unknown", "motion has primary, secondary, hold and exit");
  if (m.primary !== undefined && !primaryNames().includes(m.primary)) add(errors, `${at}.primary`, "recipe_unknown", `primary must be one of: ${primaryNames().join(", ")}`);
  const sec = m.secondary === undefined ? [] : Array.isArray(m.secondary) ? m.secondary : [m.secondary];
  if (sec.length > MAX_BLOCKS) add(errors, `${at}.secondary`, "recipe_invalid", `secondary lists at most ${MAX_BLOCKS} recipes`);
  sec.forEach((/** @type {unknown} */ n, i) => isEntry(/** @type {string} */ (n)) || add(errors, Array.isArray(m.secondary) ? `${at}.secondary[${i}]` : `${at}.secondary`, "recipe_unknown", "secondary must be an entry recipe"));
  if (m.hold !== undefined && !HOLDS.includes(m.hold)) add(errors, `${at}.hold`, "recipe_unknown", `hold must be one of: ${HOLDS.join(", ")}`);
  if (m.exit !== undefined && !EXITS.includes(m.exit)) add(errors, `${at}.exit`, "recipe_unknown", `exit must be one of: ${EXITS.join(", ")}`);
}

/** @param {Issue[]} errors @param {unknown} sfx @param {number} dur @param {string} at */
function checkSfx(errors, sfx, dur, at) {
  if (sfx === undefined) return;
  if (!Array.isArray(sfx) || sfx.length > MAX_SFX) return add(errors, at, "sfx_invalid", `sfx must be a list of at most ${MAX_SFX} cues`);
  sfx.forEach((cue, i) => {
    const p = `${at}[${i}]`;
    if (!isObject(cue) || typeof cue.name !== "string" || !TOKEN_RE.test(cue.name)) return add(errors, `${p}.name`, "sfx_cue_invalid", "name must be a short lowercase sound name");
    const a = cue.at;
    const ok = (Number.isInteger(a) && a >= 0 && a <= dur) || (typeof a === "string" && ANCHOR_RE.test(a));
    if (!ok) add(errors, `${p}.at`, "sfx_time_invalid", `at is ms from 0 to ${dur} or an anchor: focal-in, secondary-in:<n>, word:<i>`);
  });
}

/** @param {Issue[]} errors @param {any} s @param {string} at @param {{ tokens: Set<string> | null, line: any, format: string }} o */
function checkScene(errors, s, at, o) {
  const dur = durationOf(s, o.line); // a scene without dur: the reading time of its line, as the compiler uses
  if (s.dur !== undefined && !(Number.isInteger(s.dur) && s.dur >= MIN_SCENE_MS && s.dur <= MAX_SCENE_MS)) add(errors, `${at}.dur`, "scene_dur_invalid", `dur, when given, is an integer from ${MIN_SCENE_MS} to ${MAX_SCENE_MS} ms`);
  if (typeof s.background !== "string" || !TOKEN_RE.test(s.background)) add(errors, `${at}.background`, "background_invalid", "background must be a style token name");
  else if (o.tokens && !o.tokens.has(s.background)) add(errors, `${at}.background`, "background_unknown", `style token "${s.background}" does not exist in the profile`);
  if (!INTENTS.includes(s.intent)) add(errors, `${at}.intent`, "intent_invalid", `intent must be one of: ${INTENTS.join(", ")}`);
  else if (o.line && o.line.intent && o.line.intent !== s.intent) add(errors, `${at}.intent`, "intent_mismatch", `the approved line says "${o.line.intent}"`);
  const layout = typeof s.layout === "string" ? getLayout(s.layout) : null;
  if (!layout) add(errors, `${at}.layout`, "layout_unknown", `layout must be one of: ${layoutNames().join(", ")}`);
  else if (!TEMPLATE_FORMATS.includes(o.format)) add(errors, `${at}.layout`, "format_unsupported", `templates are drawn for ${TEMPLATE_FORMATS.join(", ")}`);
  if (s.transition_in !== undefined && !TRANSITIONS.includes(s.transition_in)) add(errors, `${at}.transition_in`, "transition_unknown", `transition_in must be one of: ${TRANSITIONS.join(", ")}`);
  checkMotion(errors, s.motion, `${at}.motion`);
  if (!Array.isArray(s.blocks) || s.blocks.length < 1 || s.blocks.length > MAX_BLOCKS) add(errors, `${at}.blocks`, "blocks_invalid", `blocks must be a list of 1 to ${MAX_BLOCKS}`);
  else {
    s.blocks.forEach((/** @type {any} */ b, j) => checkBlock(errors, b, `${at}.blocks[${j}]`, layout, o.line));
    const focal = s.blocks.filter((/** @type {any} */ b) => isObject(b) && b.role === "focal").length;
    if (focal !== 1) add(errors, `${at}.blocks`, focal ? "focal_multiple" : "focal_missing", `a scene has exactly one block with role focal, this one has ${focal}`);
  }
  checkSfx(errors, s.sfx, dur, `${at}.sfx`);
}

/** @param {any} s @returns {any} the v1 form of a legacy scene, for the v1 rules */
const downgrade = (s) => ({ id: s.id, dur: s.dur, background: s.background, ...(s.transition_in === undefined ? {} : { transition_in: s.transition_in }),
  blocks: (s.blocks || []).map((/** @type {any} */ b) => (b.props === undefined ? { type: b.type } : { type: b.type, props: b.props })),
  ...(s.sfx === undefined ? {} : { sfx: s.sfx.map((/** @type {any} */ c) => ({ t: c.at, cue: c.name })) }) });

/**
 * @param {unknown} doc
 * @param {{ tokens?: Iterable<string>, script?: any }} [opts] profile tokens; the approved script read as v2 (video-script-v2 toV2)
 * @returns {{ ok: boolean, errors: Issue[], totalDuration: number }}
 */
function validateScenesV2(doc, opts = {}) {
  /** @type {Issue[]} */ const errors = [];
  if (!isObject(doc)) return { ok: false, errors: [{ path: "", code: "doc_invalid", message: "document must be an object" }], totalDuration: 0 };
  const d = /** @type {any} */ (doc);
  if (d.schema !== SCHEMA) add(errors, "schema", "schema_mismatch", `schema must be "${SCHEMA}"`);
  const head = validateScenes({ ...d, schema: "video-scenes@1", scenes: [{ id: "x", dur: MIN_SCENE_MS, background: "x", blocks: [{ type: "chip" }] }] });
  errors.push(...head.errors.filter((e) => ["title", "format", "fps", "style"].includes(e.path)));
  if (typeof d.script_hash !== "string" || !HASH_RE.test(d.script_hash)) add(errors, "script_hash", "script_hash_invalid", "script_hash is the 12-character hash of the approved script");
  else if (opts.script && opts.script.hash !== d.script_hash) add(errors, "script_hash", "script_hash_mismatch", `script_hash differs from the approved script; use "${opts.script.hash}" and write the scenes from the script the person approved`);
  const tokens = opts.tokens ? new Set(opts.tokens) : null;
  let total = 0;
  if (!Array.isArray(d.scenes) || d.scenes.length < 1 || d.scenes.length > MAX_SCENES) add(errors, "scenes", "scenes_invalid", `scenes must be a list of 1 to ${MAX_SCENES}`);
  else {
    const seen = new Set();
    const legacy = [];
    d.scenes.forEach((/** @type {any} */ s, i) => {
      const at = `scenes[${i}]`;
      if (!isObject(s)) return add(errors, at, "scene_invalid", "scene must be an object");
      if (typeof s.id !== "string" || !ID_RE.test(s.id)) add(errors, `${at}.id`, "scene_id_invalid", "id must be lowercase letters, digits and dashes");
      else if (seen.has(s.id)) add(errors, `${at}.id`, "scene_id_duplicate", `scene id "${s.id}" is used twice`);
      else seen.add(s.id);
      const line = opts.script ? (opts.script.lines || []).find((/** @type {any} */ l) => l.id === s.id) || null : null;
      if (opts.script && !line) add(errors, `${at}.id`, "scene_not_in_script", `the approved script has no line "${s.id}"`);
      total += durationOf(s, line);
      if (isLegacy(s)) {
        if (s.layout !== LEGACY_LAYOUT) add(errors, `${at}.layout`, "layout_invalid", `a legacy scene uses layout "${LEGACY_LAYOUT}"`);
        legacy.push({ i, scene: downgrade(s) });
      } else checkScene(errors, s, at, { tokens, line, format: d.format });
    });
    if (legacy.length) {
      const old = validateScenes({ schema: "video-scenes@1", title: "x", format: "9:16", fps: 30, style: "x", scenes: legacy.map((x) => x.scene) }, { tokens: tokens || undefined });
      for (const e of old.errors) {
        const m = /^scenes\[(\d+)\](.*)$/.exec(e.path);
        if (m) errors.push({ ...e, path: `scenes[${legacy[Number(m[1])].i}]${m[2]}` });
      }
    }
    if (total > MAX_TOTAL_MS) add(errors, "scenes", "total_too_long", `total duration is ${total} ms, above the ${MAX_TOTAL_MS} ms limit`);
  }
  if (JSON.stringify(doc).length > MAX_BYTES) add(errors, "", "doc_too_large", `document is larger than ${MAX_BYTES} bytes`);
  return { ok: errors.length === 0, errors, totalDuration: total };
}

module.exports = { validateScenesV2, isLegacy, downgrade, SCHEMA };
