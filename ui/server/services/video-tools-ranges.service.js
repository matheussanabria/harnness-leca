// @ts-check
"use strict";
/** Pure range math of the cut adjustments (EP-27.09), in milliseconds on the source timeline. */

/** @typedef {{ from: number, to: number }} Range */

/** Takes `cut` out of the ordered kept segments. @param {Range[]} keep @param {Range} cut @returns {Range[]} */
function removeRange(keep, cut) {
  return keep.flatMap((k) => [{ from: k.from, to: Math.min(k.to, cut.from) }, { from: Math.max(k.from, cut.to), to: k.to }]).filter((r) => r.to > r.from);
}

/** Puts `back` into the kept segments, joining what touches. @param {Range[]} keep @param {Range} back @returns {Range[]} */
function restoreRange(keep, back) {
  /** @type {Range[]} */ const out = [];
  for (const range of [...keep, back].sort((a, b) => a.from - b.from)) {
    const last = out[out.length - 1];
    if (last && range.from <= last.to) last.to = Math.max(last.to, range.to);
    else out.push({ ...range });
  }
  return out;
}

/**
 * A stretch seen in the finished video, as the stretches of the source it came from.
 * @param {Range[]} keep @param {Range} range on the output timeline @returns {Range[]}
 */
function outputToSource(keep, range) {
  /** @type {Range[]} */ const out = [];
  let offset = 0;
  for (const k of keep) {
    const length = k.to - k.from;
    const from = Math.max(range.from, offset);
    const to = Math.min(range.to, offset + length);
    if (to > from) out.push({ from: k.from + from - offset, to: k.from + to - offset });
    offset += length;
  }
  return out;
}

module.exports = { removeRange, restoreRange, outputToSource };
