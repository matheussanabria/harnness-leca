// @ts-check
"use strict";
/**
 * Series of a dense moment (EP-35.01). A moment longer than a vertical clip allows becomes ordered vertical parts of
 * up to 3 min plus one horizontal candidate with the whole moment (the YouTube destination), all tied by a series id.
 * The engine may list the parts with a hook title each; without a valid list the split is local, at sentence ends,
 * never inside a word. Parts are ordered but may skip filler. Pure: no file, no engine call.
 */
const crypto = require("crypto");

const MIN_PART_MS = 20 * 1000;
const MAX_PART_MS = 3 * 60 * 1000;
const DENSE_MIN_MS = 4 * 60 * 1000; // between 3 and 4 min a moment is still one clip, trimmed as before
const MAX_DENSE_MS = 15 * 60 * 1000; // the ceiling of the YouTube destination
const MAX_PARTS = 6;
const MAX_TITLE = 120;
const SENTENCE_END = /[.!?]$/;

/** @typedef {{ startMs: number, endMs: number }} Span */
/** @typedef {Span & { title?: string }} Part */
/** @typedef {{ startMs: number, endMs: number, text?: string }} Word */

/** @param {string} title @param {number} n @param {number} of */
const tagged = (title, n, of) => `${title.slice(0, MAX_TITLE - 16)} (parte ${n} de ${of})`;

/**
 * Consecutive parts of at most `maxMs` and at least `minMs` that cover the span, each cut at a sentence end near an
 * even share of what is left (any word end when no sentence ends in reach).
 * @param {Span} span @param {Word[]} words ordered by start @param {{ maxMs?: number, minMs?: number }} [limits] @returns {Span[]}
 */
function splitSpan({ startMs, endMs }, words, { maxMs = MAX_PART_MS, minMs = MIN_PART_MS } = {}) {
  const inside = words.filter((w) => w.startMs >= startMs && w.endMs <= endMs);
  /** @type {Span[]} */ const parts = [];
  let cur = startMs;
  const wanted = Math.ceil((endMs - startMs) / (maxMs * 0.9)); // a little slack so the parts come out even
  while (endMs - cur > maxMs) {
    const ideal = cur + (endMs - cur) / Math.max(2, wanted - parts.length);
    const reach = inside.filter((w) => w.startMs >= cur && w.endMs - cur >= minMs && w.endMs - cur <= maxMs && endMs - w.endMs >= minMs);
    const sentences = reach.filter((w) => SENTENCE_END.test(w.text ?? ""));
    const pool = sentences.length ? sentences : reach;
    const cut = pool.length ? pool.reduce((a, b) => (Math.abs(b.endMs - ideal) < Math.abs(a.endMs - ideal) ? b : a)).endMs : cur + maxMs;
    parts.push({ startMs: cur, endMs: cut });
    cur = inside.find((w) => w.startMs >= cut)?.startMs ?? cut;
  }
  parts.push({ startMs: cur, endMs });
  return parts;
}

/**
 * The engine's parts that are usable: inside the moment, in order, not overlapping, at least 20 s once snapped.
 * @param {Part[] | undefined} raw @param {Span} span @param {(s: Span) => Span} snap @returns {Part[]}
 */
function validParts(raw, span, snap) {
  /** @type {Part[]} */ const out = [];
  for (const p of raw ?? []) {
    if (![p?.startMs, p?.endMs].every(Number.isFinite) || p.startMs < span.startMs || p.endMs > span.endMs) continue;
    const s = snap({ startMs: p.startMs, endMs: p.endMs });
    if (s.endMs - s.startMs < MIN_PART_MS || (out.length && s.startMs < out[out.length - 1].endMs)) continue;
    out.push({ ...s, ...(p.title ? { title: p.title } : {}) });
  }
  return out;
}

/**
 * @template {{ startMs: number, endMs: number, title: string, hook: string, reason: string, score: number, parts?: Part[], titleCheck?: "ok" | "revisar", entities?: { name: string, type: string }[] }} T
 * @param {T} c the moment, already snapped to word edges
 * @param {{ words: Word[], snap?: (s: Span) => Span, maxParts?: number, id?: string }} options `snap` moves a span to word edges
 * @returns {(Omit<T, "parts"> & { target?: string, series: { id: string, part?: number, parts: number, leftOut?: number } })[]} the vertical parts in order, then the horizontal one
 */
function planSeries(c, { words, snap = (s) => s, maxParts = MAX_PARTS, id = `r${crypto.randomBytes(4).toString("hex")}` }) {
  const span = { startMs: c.startMs, endMs: c.endMs };
  const given = validParts(c.parts, span, snap);
  /** @type {Part[]} */
  const all = (given.length ? given : [{ ...span, title: c.title }]).flatMap((p) => {
    if (p.endMs - p.startMs <= MAX_PART_MS) return [p];
    const pieces = splitSpan(p, words);
    return pieces.map((s, i) => ({ ...s, title: pieces.length > 1 ? tagged(p.title ?? c.title, i + 1, pieces.length) : p.title }));
  });
  const kept = all.slice(0, maxParts);
  const leftOut = all.length - kept.length;
  const { parts: _drop, titleCheck, ...base } = c;
  const series = (/** @type {number | undefined} */ part) => ({ id, ...(part ? { part } : {}), parts: kept.length, ...(leftOut ? { leftOut } : {}) });
  return [
    ...kept.map((p, i) => ({ ...base, startMs: p.startMs, endMs: p.endMs, title: p.title || c.title, series: series(i + 1) })),
    { ...base, ...(titleCheck ? { titleCheck } : {}), startMs: span.startMs, endMs: span.endMs, target: "youtube", series: series(undefined) },
  ];
}

module.exports = { planSeries, splitSpan, validParts, MIN_PART_MS, MAX_PART_MS, DENSE_MIN_MS, MAX_DENSE_MS, MAX_PARTS };
