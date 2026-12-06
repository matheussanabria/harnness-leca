// @ts-check
"use strict";
/**
 * Registry of the animated blocks (EP-30.03). `renderBlock` is what the scene compiler (EP-30.04) calls.
 * BLOCK_TYPES must match the list the scene validator accepts (video-scenes-schema.service.js).
 * BLOCKS_V2 are the blocks of video-scenes@2 (EP-30.17): laid out by a template slot and moved by recipes
 * (contract in v2-common.js); the v2 validator and compiler read them from here.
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

const BLOCKS_V2 = Object.freeze({
  headline: require("./headline"),
  "key-phrase": require("./key-phrase"),
  "label-line": require("./label-line"),
  "timer-ring": require("./timer-ring"),
  counter: require("./counter"),
  bar: require("./bar"),
  "scene-cards": require("./scene-cards"),
  pill: require("./pill"),
  "prompt-card": require("./prompt-card"),
  "toggle-card": require("./toggle-card"),
  "comment-field": require("./comment-field"),
  "icon-list": require("./icon-list"),
  "file-window": require("./file-window"),
  "icon-flow": require("./icon-flow"),
  "icon-badge": require("./icon-badge"),
});
const BLOCK_TYPES_V2 = Object.keys(BLOCKS_V2);

/** @param {string} type @returns {any | null} the v2 block module, or null */
const blockV2 = (type) => (Object.prototype.hasOwnProperty.call(BLOCKS_V2, type) ? /** @type {any} */ (BLOCKS_V2)[type] : null);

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

module.exports = { renderBlock, BLOCK_TYPES, BlockError, BLOCKS_V2, BLOCK_TYPES_V2, blockV2 };
