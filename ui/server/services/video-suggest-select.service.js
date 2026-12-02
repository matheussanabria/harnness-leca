// @ts-check
"use strict";
/**
 * Picks the suggestions to show (EP-28.03) from the candidates the engine returned: those below the minimum score are
 * left out (and counted), each window is clamped to 20 s to 3 min and snapped to word edges, overlaps keep the higher
 * score, and the best come first, up to `count`. The start first goes back to the premise (EP-35.03) and the clip
 * keeps how much it went back in `pulledBackMs`.
 */

const { pullBackToPremise } = require("./video-suggest-premise.service");

const MIN_MS = 20 * 1000;
const MAX_MS = 3 * 60 * 1000;
const DEFAULT_MIN_SCORE = 3; // the spike scale: Haiku gave 2 to 6

/** @typedef {{ startMs: number, endMs: number, title: string, hook: string, reason: string, score: number, premiseMs?: number, pulledBackMs?: number, entities?: { name: string, type: string }[], titleCheck?: "ok" | "revisar" }} Candidate */
/** @typedef {{ startMs: number, endMs: number }} Span */

/** The value of `xs` (ascending) nearest to `x`. @param {number[]} xs @param {number} x */
function nearest(xs, x) {
  let lo = 0, hi = xs.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (xs[mid] < x) lo = mid + 1; else hi = mid; }
  return lo > 0 && Math.abs(xs[lo - 1] - x) <= Math.abs(xs[lo] - x) ? xs[lo - 1] : xs[lo];
}

/** The largest value of `xs` (ascending) that is `<= x`, or undefined. @param {number[]} xs @param {number} x */
const atMost = (xs, x) => { let r; for (let lo = 0, hi = xs.length - 1; lo <= hi;) { const mid = (lo + hi) >> 1; if (xs[mid] <= x) { r = xs[mid]; lo = mid + 1; } else hi = mid - 1; } return r; };

/** The smallest value of `xs` (ascending) that is `>= x`, or undefined. @param {number[]} xs @param {number} x */
const atLeast = (xs, x) => { let r; for (let lo = 0, hi = xs.length - 1; lo <= hi;) { const mid = (lo + hi) >> 1; if (xs[mid] >= x) { r = xs[mid]; hi = mid - 1; } else lo = mid + 1; } return r; };

/**
 * Window of 20 s to 3 min inside the media: a short one grows around its centre, a long one keeps its start.
 * @param {Span} span @param {number} durationMs @returns {Span}
 */
function clamp({ startMs, endMs }, durationMs) {
  const len = Math.min(MAX_MS, Math.max(MIN_MS, endMs - startMs));
  let s = endMs - startMs < MIN_MS ? Math.round((startMs + endMs) / 2 - len / 2) : startMs;
  s = Math.max(0, Math.min(s, Math.max(0, durationMs - len)));
  return { startMs: s, endMs: Math.min(durationMs, s + len) };
}

/**
 * Moves the edges to the nearest word edges, then brings the length back inside 20 s to 3 min by moving the end.
 * @param {Span} span @param {{ startMs: number, endMs: number }[]} words ordered by start
 * @param {number} durationMs @returns {Span}
 */
function snap(span, words, durationMs) {
  if (!words.length) return span;
  const starts = words.map((w) => w.startMs), ends = words.map((w) => w.endMs).sort((a, b) => a - b);
  const startMs = nearest(starts, span.startMs);
  let endMs = nearest(ends, span.endMs);
  if (endMs - startMs < MIN_MS) endMs = atLeast(ends, startMs + MIN_MS) ?? Math.min(durationMs, startMs + MIN_MS);
  if (endMs - startMs > MAX_MS) endMs = atMost(ends, startMs + MAX_MS) ?? startMs + MAX_MS;
  return { startMs, endMs: Math.min(endMs, durationMs) };
}

/**
 * The candidate inside the media: start back at the premise, then clamped and snapped. `pulledBackMs` is how much
 * earlier it starts than it would without the premise, left out when zero.
 * @param {Candidate} c @param {{ startMs: number, endMs: number, text?: string }[]} words @param {number} durationMs @returns {Candidate}
 */
function fit(c, words, durationMs) {
  const spoken = /** @type {{ startMs: number, endMs: number, text: string }[]} */ (words.filter((w) => typeof w.text === "string"));
  const base = snap(clamp(c, durationMs), words, durationMs);
  const pulled = pullBackToPremise(c, spoken);
  const { premiseMs, ...plain } = c;
  if (pulled.startMs === c.startMs) return { ...plain, ...base };
  const moved = snap(clamp(pulled, durationMs), words, durationMs);
  const back = base.startMs - moved.startMs;
  return { ...plain, ...moved, ...(back > 0 ? { pulledBackMs: back } : {}) };
}

/** @param {Span} a @param {Span} b */
const overlaps = (a, b) => a.startMs < b.endMs && b.startMs < a.endMs;

/**
 * @param {Candidate[]} candidates @param {{ durationMs: number, words: { startMs: number, endMs: number }[], count: number, minScore?: number }} opts
 * @returns {{ clips: Candidate[], leftOut: number }} `leftOut` counts the candidates below the minimum score
 */
function selectClips(candidates, { durationMs, words, count, minScore = DEFAULT_MIN_SCORE }) {
  const above = candidates.filter((c) => c.score >= minScore);
  const fitted = above
    .map((c) => fit(c, words, durationMs))
    .filter((c) => c.endMs - c.startMs >= MIN_MS - 1 && c.endMs <= durationMs)
    .sort((a, b) => b.score - a.score || a.startMs - b.startMs);
  /** @type {Candidate[]} */ const chosen = [];
  for (const c of fitted) {
    if (chosen.length >= count) break;
    if (!chosen.some((o) => overlaps(o, c))) chosen.push(c);
  }
  return { clips: chosen, leftOut: candidates.length - above.length };
}

module.exports = { selectClips, clamp, snap, MIN_MS, MAX_MS, DEFAULT_MIN_SCORE };
