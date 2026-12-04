// @ts-check
"use strict";
/**
 * Shared helpers of the illustration blocks (EP-30.21). props.items are short labels, props.icons names from the
 * allowlist. props.at gives the narration word of each item (a fraction points inside the word: 12.5 is the middle of
 * word 12); the narration turns it into props.times (ms from the scene start). Without times the items are spread
 * over the scene. Items with the same time show together.
 */
const { ICONS, BlockError } = require("./v2-common");

const MAX_ITEMS = 8;

/** @param {Record<string, any>} props @returns {string[]} */
function items(props) {
  const v = props.items;
  if (!Array.isArray(v) || !v.length || v.length > MAX_ITEMS || v.some((x) => typeof x !== "string" || !x.trim())) throw new BlockError("props.items", "items_invalid", `items must be 1 to ${MAX_ITEMS} short labels`);
  const at = props.at;
  if (at !== undefined && (!Array.isArray(at) || at.length !== v.length || at.some((n) => typeof n !== "number" || !(n >= 0)))) throw new BlockError("props.at", "at_invalid", "at must list one narration word index (from 0) for each item");
  return v;
}

/** @param {Record<string, any>} props @param {number} count @returns {string[]} one icon name per item, or "" */
function icons(props, count) {
  const v = props.icons === undefined ? [] : props.icons;
  if (!Array.isArray(v) || v.some((x) => !Object.prototype.hasOwnProperty.call(ICONS, x))) throw new BlockError("props.icons", "icon_unknown", `icons must be a list of: ${Object.keys(ICONS).join(", ")}`);
  return Array.from({ length: count }, (_, i) => v[i] || "");
}

/**
 * @param {any} input block render input @param {number} count
 * @returns {number[]} when each item shows, ms after the block entry
 */
function revealTimes(input, count) {
  const times = input.props.times;
  const room = Math.max(0, input.remaining - 700);
  const step = Math.min(450, room / Math.max(1, count));
  return Array.from({ length: count }, (_, i) => {
    const t = Array.isArray(times) && Number.isFinite(times[i]) ? times[i] - input.entryAt : 150 + i * step;
    return Math.round(Math.max(0, Math.min(room, t)));
  });
}

module.exports = { items, icons, revealTimes, MAX_ITEMS };
