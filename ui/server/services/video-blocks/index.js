// @ts-check
"use strict";
/**
 * Registry of the animated blocks (EP-30.03). `renderBlock` is what the scene compiler (EP-30.04) calls.
 * BLOCK_TYPES must match the list the scene validator accepts (video-scenes-schema.service.js).
 */
const { BlockError, checkCtx } = require("./common");

const BLOCKS = {
  "kinetic-caption": require("./kinetic-caption"),
  "step-number": require("./step-number"),
  chip: require("./chip"),
  "prompt-typewriter": require("./prompt-typewriter"),
  "cta-comment": require("./cta-comment"),
};
const BLOCK_TYPES = Object.keys(BLOCKS);

/**
 * @param {{ type: string, props?: Record<string, unknown> }} block
 * @param {any} ctx see common.js
 * @returns {{ html: string, tracks: { target: string, keys: object[] }[], boxes: object[], minDuration: number, trackCount: number, fits: boolean }}
 *   `boxes` are the estimated text boxes in px of the frame (EP-30.15), the input of the structural lint
 *   `fits` is false when the scene is shorter than the block needs to finish its animation (a warning, not an error)
 */
function renderBlock(block, ctx) {
  checkCtx(ctx);
  const impl = block && Object.prototype.hasOwnProperty.call(BLOCKS, block.type) ? /** @type {any} */ (BLOCKS)[block.type] : null;
  if (!impl) throw new BlockError("type", "block_type_unknown", `unknown block type "${block && block.type}"`);
  const out = impl.render(block.props || {}, ctx);
  return { html: out.html, tracks: out.tracks, boxes: out.boxes, minDuration: out.minDuration, trackCount: out.tracks.length, fits: ctx.dur >= out.minDuration };
}

module.exports = { renderBlock, BLOCK_TYPES, BlockError };
