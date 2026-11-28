// @ts-check
"use strict";
/**
 * Pure planning of the automatic cuts by pause (EP-27.05, ADR-021). A cut only exists between two words (or before the
 * first and after the last one), keeps `padMs` next to each word and, when the audio silences are known, only removes
 * what is also silent: laughter or a demonstration with sound and no speech stays in the video.
 */

const DEFAULT_MIN_PAUSE_MS = 400;
const DEFAULT_PAD_MS = 80;
const MIN_CUT_MS = 100;
const MAX_SEGMENTS = 1000; // same limit as video-edit@1

/** @typedef {{ from: number, to: number }} Range  milliseconds on the source timeline */

class CutsError extends Error {
  /** @param {string} code @param {string} message */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** @param {number} value @param {number} min @param {number} max @param {string} code @param {string} name */
function checkInteger(value, min, max, code, name) {
  if (!Number.isInteger(value) || value < min || value > max) throw new CutsError(code, `${name} precisa ser um inteiro entre ${min} e ${max}.`);
}

/**
 * Stretches without words longer than `minPauseMs`, already shortened by the padding.
 * @param {{ startMs: number, endMs: number }[]} words @param {number} sourceMs @param {number} minPauseMs @param {number} padMs
 * @returns {Range[]}
 */
function pauseRanges(words, sourceMs, minPauseMs, padMs) {
  const ordered = [...words].sort((a, b) => a.startMs - b.startMs);
  /** @type {Range[]} */ const out = [];
  let spokenUntil = 0; // running maximum: overlapping words never open a pause inside a longer word
  const add = (/** @type {number} */ start, /** @type {number} */ end, /** @type {boolean} */ first, /** @type {boolean} */ last) => {
    if (end - start <= minPauseMs) return;
    out.push({ from: first ? 0 : start + padMs, to: last ? sourceMs : end - padMs });
  };
  ordered.forEach((word, i) => {
    add(spokenUntil, Math.min(word.startMs, sourceMs), i === 0, false);
    spokenUntil = Math.max(spokenUntil, Math.min(word.endMs, sourceMs));
  });
  add(spokenUntil, sourceMs, false, true);
  return out;
}

/** Parts present in both ordered lists. @param {Range[]} a @param {Range[]} b @returns {Range[]} */
function intersect(a, b) {
  /** @type {Range[]} */ const out = [];
  for (const x of a) {
    for (const y of b) {
      const from = Math.max(x.from, y.from);
      const to = Math.min(x.to, y.to);
      if (to > from) out.push({ from, to });
    }
  }
  return out.sort((m, n) => m.from - n.from);
}

/**
 * @param {{ startMs: number, endMs: number }[]} words transcription words on the source timeline
 * @param {{ sourceMs: number, minPauseMs?: number, padMs?: number, silences?: Range[] }} options
 *   `silences` omitted means unknown: the cuts then come from the words alone.
 * @returns {{ keep: Range[], cuts: Range[], outputMs: number, removedMs: number, dropped: number }}
 */
function planCuts(words, { sourceMs, minPauseMs = DEFAULT_MIN_PAUSE_MS, padMs = DEFAULT_PAD_MS, silences }) {
  checkInteger(minPauseMs, 100, 5000, "invalid_pause", "A pausa minima (ms)");
  checkInteger(padMs, 0, 500, "invalid_pad", "A folga (ms)");
  if (!Number.isInteger(sourceMs) || sourceMs <= 0) throw new CutsError("invalid_source_duration", "Duracao do video desconhecida.");
  if (!words.length) throw new CutsError("no_words", "A transcricao nao tem palavras: nao ha como cortar por pausa.");
  let cuts = pauseRanges(words, sourceMs, minPauseMs, padMs);
  if (silences) cuts = intersect(cuts, silences);
  cuts = cuts.filter((c) => c.to - c.from >= MIN_CUT_MS);
  // Over the segment limit, the shortest cuts are given up first.
  const dropped = Math.max(0, cuts.length - (MAX_SEGMENTS - 1));
  if (dropped) cuts = [...cuts].sort((a, b) => b.to - b.from - (a.to - a.from)).slice(0, MAX_SEGMENTS - 1).sort((a, b) => a.from - b.from);
  /** @type {Range[]} */ const keep = [];
  let cursor = 0;
  for (const cut of cuts) {
    if (cut.from > cursor) keep.push({ from: cursor, to: cut.from });
    cursor = cut.to;
  }
  if (sourceMs > cursor) keep.push({ from: cursor, to: sourceMs });
  const outputMs = keep.reduce((n, k) => n + k.to - k.from, 0);
  return { keep, cuts, outputMs, removedMs: sourceMs - outputMs, dropped };
}

module.exports = { planCuts, pauseRanges, intersect, CutsError, DEFAULT_MIN_PAUSE_MS, DEFAULT_PAD_MS, MIN_CUT_MS, MAX_SEGMENTS };
