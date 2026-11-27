// @ts-check
"use strict";
/**
 * Pure layout of word captions (EP-27.06, ADR-021): words become captions@1, captions are cut into pages of at most
 * two lines, and the pages become a timeline of visual states (one image per state, never one per frame).
 * No I/O and nothing visual here: the look belongs to the render page.
 */
const { validateCaptions, SCHEMA } = require("./video-schema-captions");

const DEFAULTS = { maxLines: 2, maxCharsPerLine: 22, position: "bottom" };
const PAUSE_BREAK_MS = 600;
const HOLD_MS = 300;
const SENTENCE_END = /[.!?]["')\]]?$/;

/** @typedef {{ text: string, startMs: number, endMs: number }} Word */
/** @typedef {{ lines: number[][], startMs: number, endMs: number }} Page  lines hold indexes into words */
/** @typedef {{ startMs: number, endMs: number, page: number | null, active: number | null }} State */

/**
 * @param {Word[]} words words on the output timeline
 * @param {{ language?: string, highlight?: "word" | "none", maxLines?: number, maxCharsPerLine?: number, position?: string, style?: object }} [options]
 */
function buildCaptions(words, options = {}) {
  const layout = {
    maxLines: options.maxLines ?? DEFAULTS.maxLines,
    maxCharsPerLine: options.maxCharsPerLine ?? DEFAULTS.maxCharsPerLine,
    position: options.position ?? DEFAULTS.position,
  };
  const doc = {
    schema: SCHEMA, language: options.language || "pt", layout, highlight: options.highlight || "word",
    words: words.map((w) => ({ text: w.text, startMs: w.startMs, endMs: w.endMs })),
    ...(options.style ? { style: options.style } : {}),
  };
  const check = validateCaptions(doc);
  if (!check.ok) throw Object.assign(new Error(`captions@1 invalido: ${check.errors[0].code} em ${check.errors[0].path}`), { code: "invalid_captions", errors: check.errors });
  return doc;
}

/**
 * Greedy pages: a page ends at a pause, after the end of a sentence, or when the next word does not fit in the allowed
 * lines. A word longer than a line gets a line of its own.
 * @param {{ words: Word[], layout?: { maxLines?: number, maxCharsPerLine?: number } }} doc
 * @returns {Page[]}
 */
function paginate(doc) {
  const maxLines = doc.layout?.maxLines ?? DEFAULTS.maxLines;
  const maxChars = doc.layout?.maxCharsPerLine ?? DEFAULTS.maxCharsPerLine;
  /** @type {Page[]} */ const pages = [];
  /** @type {number[][]} */ let lines = [];
  let lineLength = 0;
  const flush = () => {
    if (!lines.length) return;
    const indexes = lines.flat();
    pages.push({ lines, startMs: doc.words[indexes[0]].startMs, endMs: Math.max(...indexes.map((i) => doc.words[i].endMs)) });
    lines = [];
    lineLength = 0;
  };
  doc.words.forEach((word, i) => {
    const previous = doc.words[i - 1];
    if (previous && (word.startMs - previous.endMs >= PAUSE_BREAK_MS || SENTENCE_END.test(previous.text))) flush();
    const fits = lines.length > 0 && lineLength + 1 + word.text.length <= maxChars;
    if (fits) {
      lines[lines.length - 1].push(i);
      lineLength += 1 + word.text.length;
      return;
    }
    if (lines.length >= maxLines) flush();
    lines.push([i]);
    lineLength = word.text.length;
  });
  flush();
  return pages;
}

/**
 * Contiguous visual states from 0 to the end. The highlight stays on a word until the next one starts, so small gaps
 * do not flicker; a page stays up to HOLD_MS after its last word, then the screen is clear until the next page.
 * @param {{ words: Word[], highlight?: string, layout?: object }} doc @param {Page[]} pages
 * @param {{ durationMs?: number }} [options]
 * @returns {State[]}
 */
function buildStates(doc, pages, options = {}) {
  const lastEnd = pages.length ? pages[pages.length - 1].endMs + HOLD_MS : 0;
  const duration = options.durationMs ?? lastEnd;
  /** @type {State[]} */ const states = [];
  let cursor = 0;
  /** @param {number} start @param {number} end @param {number | null} page @param {number | null} active */
  const push = (start, end, page, active) => {
    const from = Math.max(cursor, start);
    const to = Math.min(end, duration);
    if (to <= from) return;
    states.push({ startMs: from, endMs: to, page, active });
    cursor = to;
  };
  pages.forEach((page, p) => {
    const until = Math.min(page.endMs + HOLD_MS, pages[p + 1] ? pages[p + 1].startMs : Number.MAX_SAFE_INTEGER);
    push(cursor, page.startMs, null, null);
    if (doc.highlight === "none") return push(page.startMs, until, p, null);
    const indexes = page.lines.flat();
    indexes.forEach((word, k) => {
      const next = indexes[k + 1];
      push(doc.words[word].startMs, next === undefined ? until : doc.words[next].startMs, p, word);
    });
  });
  push(cursor, duration, null, null);
  return states;
}

/**
 * States on the frame grid of the output video, with half-open ranges [startFrame, endFrame). A state shorter than a
 * frame disappears and its neighbours stay contiguous.
 * @param {State[]} states @param {number} fps
 */
function toFrames(states, fps) {
  /** @type {{ startFrame: number, endFrame: number, page: number | null, active: number | null }[]} */ const frames = [];
  for (const state of states) {
    const startFrame = Math.round((state.startMs * fps) / 1000);
    const endFrame = Math.round((state.endMs * fps) / 1000);
    if (endFrame > startFrame) frames.push({ startFrame, endFrame, page: state.page, active: state.active });
  }
  return frames;
}

module.exports = { buildCaptions, paginate, buildStates, toFrames, DEFAULTS, PAUSE_BREAK_MS, HOLD_MS };
