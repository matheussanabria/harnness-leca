// @ts-check
"use strict";
/**
 * Pure helpers of the transcription (EP-27.04, ADR-021): turn what an engine reports into the `words` of
 * transcricao.json (compatible with captions@1) and into an .srt. No I/O.
 */

const MAX_WORD_LENGTH = 40; // same limit as captions@1
const UNSAFE_CHARS = /[<>{};\\\u0000-\u001f\u007f]/g;
const SRT_MAX_WORDS = 7;
const SRT_MAX_CHARS = 42;
const SRT_MAX_MS = 5000;
const SRT_PAUSE_MS = 600;

/** @typedef {{ text: string, startMs: number, endMs: number }} Word */

/**
 * Cleans one engine word: trims, removes markup and control characters, caps the length.
 * @param {unknown} text @returns {string}
 */
function cleanText(text) {
  return String(text ?? "").replace(UNSAFE_CHARS, "").trim().slice(0, MAX_WORD_LENGTH).trim();
}

/**
 * Words in seconds from an engine (`{ text, start, end }`) to the contract (`{ text, startMs, endMs }`): integer
 * milliseconds, empty words dropped, zero or negative length fixed to 1 ms, ordered by start.
 * @param {{ text?: unknown, start?: unknown, end?: unknown }[]} raw
 * @returns {Word[]}
 */
function normalizeWords(raw) {
  /** @type {Word[]} */ const words = [];
  for (const item of Array.isArray(raw) ? raw : []) {
    const text = cleanText(item && item.text);
    const start = Math.round(Number(item && item.start) * 1000);
    let end = Math.round(Number(item && item.end) * 1000);
    if (!text || !Number.isFinite(start) || start < 0) continue;
    if (!Number.isFinite(end) || end <= start) end = start + 1;
    words.push({ text, startMs: start, endMs: end });
  }
  return words.sort((a, b) => a.startMs - b.startMs);
}

/** @param {number} ms */
function srtTime(ms) {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const pad = (/** @type {number} */ n, /** @type {number} */ w = 2) => String(n).padStart(w, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms % 1000, 3)}`;
}

/**
 * Groups words into subtitle cues: a cue ends at a pause, at 7 words, 42 characters or 5 s.
 * @param {Word[]} words
 */
function toSrt(words) {
  /** @type {Word[][]} */ const cues = [];
  /** @type {Word[]} */ let current = [];
  const flush = () => { if (current.length) cues.push(current); current = []; };
  for (const word of words) {
    const last = current[current.length - 1];
    const chars = current.reduce((n, w) => n + w.text.length + 1, 0) + word.text.length;
    if (last && (word.startMs - last.endMs >= SRT_PAUSE_MS || current.length >= SRT_MAX_WORDS || chars > SRT_MAX_CHARS || word.endMs - current[0].startMs > SRT_MAX_MS)) flush();
    current.push(word);
  }
  flush();
  return cues.map((cue, i) => `${i + 1}\n${srtTime(cue[0].startMs)} --> ${srtTime(cue[cue.length - 1].endMs)}\n${cue.map((w) => w.text).join(" ")}\n`).join("\n");
}

module.exports = { normalizeWords, toSrt, srtTime, cleanText, MAX_WORD_LENGTH };
