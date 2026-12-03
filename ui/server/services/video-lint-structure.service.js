// @ts-check
"use strict";
/**
 * Structural lint of a compiled scene document (EP-30.15, Motion 2.0 F1; rules L1 to L7 of motion design 4.5).
 * Pure: no I/O, no DOM. It works on the estimated text boxes the blocks return (video-blocks/layout.js), so the same
 * document always gives the same issues. Errors block the compile; warnings are passed on to the caller.
 *
 *   L1 exactly one focal block per scene                  (error)   focal_missing, focal_multiple
 *   L2 font size at or above the type floor of its kind    (error)   font_below_floor
 *   L3 every text box inside the safe box, 8 px tolerance  (error)   text_in_safe_area
 *   L4 text boxes of one scene do not overlap              (warning) text_overlap
 *   L5 at most 4 blocks that carry text per scene          (warning) scene_dense (a bar, cards or a line are decoration)
 *   L6 the same block recipe in 3 scenes in a row          (warning) recipe_repeated
 *   L7 scene long enough to read: max(1200, 400 + 330 per word) ms (warning) scene_too_short_to_read
 */
const { floorOf, safeBox } = require("./video-style-layout.service");

const TOLERANCE_PX = 8;
const OVERLAP_RATIO = 0.04;
const MAX_BLOCKS = 4;
const REPEAT_RUN = 3;
const KIND_FLOOR = { label: "absolute", body: "body", caption: "caption" };

/** @typedef {{ pid: string, kind: string, fontPx: number, text: string, x: number, y: number, w: number, h: number }} Box */
/** @typedef {{ path: string, dur: number, blocks: { type: string, role: string, boxes: Box[] }[] }} LintScene */
/** @typedef {{ path: string, code: string, message: string }} Issue */

/** @param {Box} a @param {Box} b @returns {boolean} the overlap is more than 4% of the smaller box */
function overlaps(a, b) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 && (w * h) / Math.max(1, Math.min(a.w * a.h, b.w * b.h)) > OVERLAP_RATIO;
}

/** @param {LintScene} scene @returns {number} words a person has to read (labels excluded) */
const readableWords = (scene) => scene.blocks.flatMap((b) => b.boxes).filter((x) => x.kind !== "label")
  .reduce((n, x) => n + x.text.split(/\s+/).filter(Boolean).length, 0);

/**
 * @param {{ profile: any, size: { w: number, h: number }, scenes: LintScene[] }} input
 * @returns {{ errors: Issue[], warnings: Issue[] }}
 */
function lintStructure({ profile, size, scenes }) {
  /** @type {Issue[]} */ const errors = [];
  /** @type {Issue[]} */ const warnings = [];
  const floor = floorOf(profile);
  const safe = safeBox(profile, size);

  scenes.forEach((scene, i) => {
    const focal = scene.blocks.filter((b) => b.role === "focal").length;
    if (focal !== 1) {
      errors.push({ path: scene.path, code: focal ? "focal_multiple" : "focal_missing", message: `a scene needs exactly one focal element, this one has ${focal}` });
    }
    scene.blocks.forEach((block, j) => {
      const at = `${scene.path}.blocks[${j}]`;
      for (const box of block.boxes) {
        const min = floor[/** @type {"absolute" | "body" | "caption"} */ (KIND_FLOOR[/** @type {"label" | "body" | "caption"} */ (box.kind)] || "absolute")];
        if (box.fontPx < min) {
          errors.push({ path: at, code: "font_below_floor", message: `${box.pid} is ${box.fontPx} px, below the ${box.kind} floor of ${min} px (at 1080 wide)` });
        }
        const out = box.x < safe.x0 - TOLERANCE_PX || box.x + box.w > safe.x1 + TOLERANCE_PX || box.y < safe.y0 - TOLERANCE_PX || box.y + box.h > safe.y1 + TOLERANCE_PX;
        if (out) {
          errors.push({ path: at, code: "text_in_safe_area", message: `${box.pid} spans x ${Math.round(box.x)}..${Math.round(box.x + box.w)}, y ${Math.round(box.y)}..${Math.round(box.y + box.h)} and leaves the safe box x ${safe.x0}..${safe.x1}, y ${safe.y0}..${safe.y1}` });
        }
      }
    });
    const all = scene.blocks.flatMap((b, j) => b.boxes.map((box) => ({ box, j })));
    for (let a = 0; a < all.length; a++) {
      for (let b = a + 1; b < all.length; b++) {
        if (all[a].j !== all[b].j && overlaps(all[a].box, all[b].box)) {
          warnings.push({ path: scene.path, code: "text_overlap", message: `${all[a].box.pid} and ${all[b].box.pid} overlap by more than ${OVERLAP_RATIO * 100}% of the smaller one` });
        }
      }
    }
    const texty = scene.blocks.filter((b) => b.boxes.some((x) => x.text.trim() !== "")).length;
    if (texty > MAX_BLOCKS) {
      warnings.push({ path: scene.path, code: "scene_dense", message: `${texty} blocks with text in one scene, the guide is ${MAX_BLOCKS} (one idea per scene; blocks without text are not counted)` });
    }
    const need = Math.max(1200, 400 + 330 * readableWords(scene));
    if (scene.dur < need) {
      warnings.push({ path: scene.path, code: "scene_too_short_to_read", message: `${scene.dur} ms is below the ${need} ms a person needs to read ${readableWords(scene)} words` });
    }
    const recipe = (/** @type {LintScene} */ s) => s.blocks.map((b) => b.type).join("+");
    if (i >= REPEAT_RUN - 1 && scenes.slice(i - REPEAT_RUN + 1, i + 1).every((s) => recipe(s) === recipe(scene))) {
      warnings.push({ path: scene.path, code: "recipe_repeated", message: `the recipe "${recipe(scene)}" runs in ${REPEAT_RUN} scenes in a row` });
    }
  });
  return { errors, warnings };
}

module.exports = { lintStructure, TOLERANCE_PX };
