// @ts-check
"use strict";
/**
 * EP-28.10 spike: shared pieces of the suggestion scripts (paths, data loading, clip rules, result files).
 * Every mode returns exactly N clips of 30 to 90 s, non-overlapping, as { startMs, endMs, score, reason }.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..", "..");
// Worktrees keep no data: the input lives in the main checkout (override with SPIKE_DATA_DIR).
const MAIN_ROOT = process.env.SPIKE_MAIN_ROOT || path.resolve(ROOT, "..", "..", "..");
const VIDEO_DIR = process.env.SPIKE_DATA_DIR || path.join(MAIN_ROOT, "projects", "harness-leca", "video", "demo-legendas");
const WORK = path.join(VIDEO_DIR, "trabalho");
const OUT = path.join(WORK, "spike-sugestao");

const N = 5;
const MIN_MS = 30000;
const MAX_MS = 90000;

/** @typedef {{ startMs: number, endMs: number, score: number, reason: string }} Clip */
/** @typedef {{ text: string, startMs: number, endMs: number }} Word */
/** @typedef {{ startMs: number, endMs: number, text: string, firstWord: number, lastWord: number }} Sentence */

/** @param {string} file @returns {any} */
const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));

/** @returns {{ words: Word[], sentences: Sentence[], durationMs: number }} */
function loadInput() {
  const t = readJson(path.join(WORK, "transcricao.json"));
  const idx = readJson(path.join(WORK, "indice.json"));
  return { words: t.words, sentences: idx.sentences, durationMs: t.durationMs };
}

/** @param {string} name @param {any} data */
function writeOut(name, data) {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, name), JSON.stringify(data, null, 2), "utf8");
}

/** Fits a clip into [MIN_MS, MAX_MS] around its centre and inside the media. */
function fitClip(startMs, endMs, durationMs) {
  let dur = Math.max(MIN_MS, Math.min(MAX_MS, endMs - startMs));
  const centre = (startMs + endMs) / 2;
  let s = Math.round(centre - dur / 2);
  if (s < 0) s = 0;
  if (s + dur > durationMs) s = Math.max(0, durationMs - dur);
  return { startMs: s, endMs: s + dur };
}

const overlaps = (a, b) => a.startMs < b.endMs && b.startMs < a.endMs;

/**
 * Highest scores first, skipping anything that overlaps a clip already chosen; clips are fitted to 30-90 s first.
 * @param {Clip[]} candidates @param {number} durationMs @param {number} [n]
 * @returns {Clip[]}
 */
function pickTop(candidates, durationMs, n = N) {
  const fitted = candidates.map((c) => ({ ...c, ...fitClip(c.startMs, c.endMs, durationMs) }));
  fitted.sort((a, b) => b.score - a.score);
  /** @type {Clip[]} */
  const chosen = [];
  for (const c of fitted) {
    if (chosen.length >= n) break;
    if (!chosen.some((o) => overlaps(o, c))) chosen.push(c);
  }
  return chosen.sort((a, b) => a.startMs - b.startMs);
}

/** @param {number} ms */
function fmt(ms) {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/** Samples the resident memory of this process every second; returns stop() with the peak in MB. */
function trackOwnRss() {
  let peak = process.memoryUsage().rss;
  const timer = setInterval(() => { peak = Math.max(peak, process.memoryUsage().rss); }, 1000);
  return { stop: () => { clearInterval(timer); peak = Math.max(peak, process.memoryUsage().rss); return Math.round(peak / 1048576); } };
}

module.exports = { ROOT, VIDEO_DIR, WORK, OUT, N, MIN_MS, MAX_MS, readJson, loadInput, writeOut, fitClip, overlaps, pickTop, fmt, trackOwnRss };
