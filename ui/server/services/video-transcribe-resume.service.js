// @ts-check
"use strict";
/**
 * Resuming a transcription (EP-28.02). `transcricao.partial.jsonl` holds one header line (`meta`), the segments as they
 * arrive and a `window` line after each finished window. Only what comes before the last `window` line is final, so
 * that is what a new run keeps; the engine then skips the windows that end there. A different source, model, language
 * or voice filter starts from zero.
 * Units: `window` in the partial file is SECONDS of audio (the worker's `end`); `resumeFrom` stays in seconds for the
 * engine, while `peekProgress` converts to milliseconds for the panel.
 */
const fs = require("fs");

/** @typedef {{ source: string, model: string, language: string, vad: boolean, audioBytes: number }} Meta */
/** @typedef {import("./video-transcribe-words.service").Word} Word */

/**
 * The finished part of a partial file: everything before its last `window` line. Safe to call while the job appends to
 * the file, because a line still being written ends what is read. Null when no window is finished.
 * @param {string} file
 * @returns {{ meta: Meta, words: Word[], segments: number, untilSeconds: number } | null}
 */
function readFinished(file) {
  let text;
  try { text = fs.readFileSync(file, "utf8"); } catch { return null; }
  /** @type {any[]} */ const lines = [];
  for (const raw of text.split("\n")) {
    if (!raw.trim()) continue;
    try { lines.push(JSON.parse(raw)); } catch { break; } // a line cut by a crash ends what can be trusted
  }
  const meta = lines[0]?.meta;
  if (!meta) return null;
  let lastWindow = -1;
  lines.forEach((l, i) => { if (typeof l.window === "number") lastWindow = i; });
  if (lastWindow < 0) return null;
  /** @type {Word[]} */ const words = [];
  let segments = 0;
  for (const l of lines.slice(1, lastWindow)) {
    if (Array.isArray(l.words)) { words.push(...l.words); segments += 1; }
  }
  return { meta, words, segments, untilSeconds: lines[lastWindow].window };
}

/**
 * @param {string} file @param {Meta} meta
 * @returns {{ words: Word[], segments: number, resumeFrom: number }}
 */
function loadResume(file, meta) {
  const done = readFinished(file);
  if (!done || JSON.stringify(done.meta) !== JSON.stringify(meta)) return { words: [], segments: 0, resumeFrom: 0 };
  return { words: done.words, segments: done.segments, resumeFrom: done.untilSeconds };
}

/**
 * What a partial file already holds, for the panel: the end of the last finished window and the audio length estimated
 * from the header (16 kHz mono 16-bit PCM: 32 bytes per ms after the 44-byte WAV header). Null when nothing is final.
 * @param {string} file @returns {{ doneMs: number, totalMs: number } | null}
 */
function peekProgress(file) {
  let text;
  try { text = fs.readFileSync(file, "utf8"); } catch { return null; }
  let doneMs = -1;
  let bytes = 0;
  for (const raw of text.split("\n")) {
    if (!raw.trim()) continue;
    let line;
    try { line = JSON.parse(raw); } catch { break; }
    if (line?.meta) bytes = Number(line.meta.audioBytes) || 0;
    if (typeof line?.window === "number") doneMs = Math.round(line.window * 1000);
  }
  return doneMs < 0 ? null : { doneMs, totalMs: Math.max(0, Math.round((bytes - 44) / 32)) };
}

/** Starts the file again with the header and what is kept. @param {string} file @param {Meta} meta @param {{ words: Word[], resumeFrom: number }} kept */
function startPartial(file, meta, kept) {
  const lines = [JSON.stringify({ meta })];
  if (kept.resumeFrom > 0) {
    lines.push(JSON.stringify({ start: 0, end: kept.resumeFrom, words: kept.words }), JSON.stringify({ window: kept.resumeFrom }));
  }
  fs.writeFileSync(file, `${lines.join("\n")}\n`);
}

module.exports = { loadResume, startPartial, peekProgress, readFinished };
