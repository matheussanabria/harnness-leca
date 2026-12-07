// @ts-check
"use strict";
/**
 * EP-35.07: a clip longer than the limit of a vertical destination becomes consecutive parts of at most that limit
 * (TikTok 60 s, Reels and Shorts 3 min) in the fewest parts that fit, cut at sentence ends near an even share and
 * never inside a word. A horizontal destination is never split. Limits come from `video-targets`, not from
 * numbers here. Pure: no file, no engine call.
 */
const { MAX_PARTS } = require("./video-suggest-series.service");
const { targetFor, isVertical } = require("./video-targets");
const { keysForPart } = require("./video-crop-keys.service");

/** @typedef {{ id: string, parentId?: string, title: string, target: string, startMs: number, endMs: number, cropX?: number, cropKeys?: import("./video-crop-keys.service").CropKey[], layout?: "frame" | "fit", view?: number, facecam?: import("./video-facecam.service").Facecam }} Unit */
/** @typedef {{ startMs: number, endMs: number, text?: string }} Word */

const MAX_TITLE = 120;
const tagged = (/** @type {string} */ title, /** @type {number} */ n, /** @type {number} */ of) => `${title.slice(0, MAX_TITLE - 16)} (parte ${n} de ${of})`;

/** Equal shares, used when the words give no usable cut. @param {number} startMs @param {number} endMs @param {number} maxMs */
function evenSplit(startMs, endMs, maxMs) {
  const n = Math.ceil((endMs - startMs) / maxMs);
  const size = (endMs - startMs) / n;
  return Array.from({ length: n }, (_, i) => ({ startMs: Math.round(startMs + i * size), endMs: i === n - 1 ? endMs : Math.round(startMs + (i + 1) * size) }));
}

const SENTENCE_END = /[.!?]$/;

/**
 * `n` parts of at most `maxMs` and at least `minMs`: each cut is the sentence end (any word end when none) closest to
 * an even share of what is left, among the cuts after which the rest still fits in the parts that remain.
 * @param {number} startMs @param {number} endMs @param {number} n @param {number} maxMs @param {number} minMs @param {Word[]} words
 */
function cutAtSentences(startMs, endMs, n, maxMs, minMs, words) {
  const inside = words.filter((w) => w.startMs >= startMs && w.endMs <= endMs);
  /** @type {{ startMs: number, endMs: number }[]} */ const parts = [];
  let cur = startMs;
  for (let left = n; left > 1; left--) {
    const ideal = cur + (endMs - cur) / left;
    const reach = inside.filter((w) => w.startMs >= cur && w.endMs - cur >= minMs && w.endMs - cur <= maxMs && endMs - w.endMs >= minMs * (left - 1) && endMs - w.endMs <= maxMs * (left - 1));
    const sentences = reach.filter((w) => SENTENCE_END.test(w.text ?? ""));
    const pool = sentences.length ? sentences : reach;
    if (!pool.length) return null;
    const cut = pool.reduce((a, b) => (Math.abs(b.endMs - ideal) < Math.abs(a.endMs - ideal) ? b : a)).endMs;
    parts.push({ startMs: cur, endMs: cut });
    cur = inside.find((w) => w.startMs >= cut)?.startMs ?? cut;
  }
  parts.push({ startMs: cur, endMs });
  return parts;
}

/**
 * Spans of one output for a destination: the clip itself when it fits, else the parts.
 * @param {{ startMs: number, endMs: number }} span @param {string} targetId @param {Word[]} [words]
 * @returns {{ spans: { startMs: number, endMs: number }[], leftOut: number }} `leftOut`: parts beyond the limit of 6
 */
function splitSpans(span, targetId, words = []) {
  const target = targetFor(targetId);
  const whole = { spans: [{ startMs: span.startMs, endMs: span.endMs }], leftOut: 0 };
  if (!target || !isVertical(target.size)) return whole;
  const maxMs = target.maxSeconds * 1000, minMs = target.minSeconds * 1000;
  if (span.endMs - span.startMs <= maxMs) return whole;
  const n = Math.ceil((span.endMs - span.startMs) / maxMs);
  let parts = cutAtSentences(span.startMs, span.endMs, n, maxMs, minMs, words);
  if (!parts || parts.some((p) => p.endMs - p.startMs > maxMs || p.endMs - p.startMs < minMs)) parts = evenSplit(span.startMs, span.endMs, maxMs);
  return { spans: parts.slice(0, MAX_PARTS), leftOut: Math.max(0, parts.length - MAX_PARTS) };
}

/**
 * The outputs of one unit of the batch for its own destination: the unit when it fits, else its parts, ordered, with
 * "(parte N de M)" in the title and `<id>-pN` as id so folder names keep the order.
 * @param {Unit} unit @param {Word[]} [words] @returns {{ units: Unit[], leftOut: number }}
 */
function splitUnit(unit, words = []) {
  const { spans, leftOut } = splitSpans(unit, unit.target, words);
  if (spans.length === 1 && !leftOut) return { units: [unit], leftOut: 0 };
  const parentId = unit.parentId ?? unit.id;
  return {
    leftOut,
    units: spans.map((s, i) => {
      const { cropKeys: _keys, cropX: _base, ...rest } = unit;
      const framing = unit.cropKeys ? keysForPart(unit.cropX, unit.cropKeys, s.startMs - unit.startMs, s.endMs - unit.startMs) : { cropX: unit.cropX, cropKeys: [] };
      return { ...rest, id: `${unit.id}-p${i + 1}`, parentId, title: tagged(unit.title, i + 1, spans.length), startMs: s.startMs, endMs: s.endMs, ...(framing.cropX === undefined ? {} : { cropX: framing.cropX }), ...(framing.cropKeys.length ? { cropKeys: framing.cropKeys } : {}) };
    }),
  };
}

module.exports = { splitUnit, splitSpans };
