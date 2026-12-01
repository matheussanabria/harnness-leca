// @ts-check
"use strict";
/**
 * The text a video has right now (EP-28.11): the final transcription when there is one, else the finished windows of
 * `trabalho/transcricao.partial.jsonl`, marked `partial` with `transcribedUntilMs`. Reading never touches the job: it
 * works while the transcription runs and after it was interrupted or failed. Only screens that accept an unfinished
 * text use this; captions, suggestions and word correction keep reading the final file (`readWords`).
 */
const { resolveInside } = require("../../../tools/lib/video/paths");
const { PanelError, readWords } = require("./video-panel-state.service");
const { readFinished } = require("./video-transcribe-resume.service");

/** @typedef {import("./video-transcribe-words.service").Word} Word */
/** @typedef {{ language: string, words: Word[], partial?: true, transcribedUntilMs?: number }} TranscriptView */

/**
 * @param {string} dir absolute folder of one video
 * @returns {TranscriptView} throws 404 `no_transcription` while no window is finished
 */
function readTranscriptView(dir) {
  try { return readWords(dir); } catch (err) {
    if (!(err instanceof PanelError) || err.code !== "no_transcription") throw err;
    const done = readFinished(resolveInside(dir, "trabalho/transcricao.partial.jsonl"));
    // The job may have written the final file and removed the partial one between the two reads.
    if (!done) return readWords(dir);
    const words = done.words.sort((a, b) => a.startMs - b.startMs);
    return { language: done.meta.language, words, partial: true, transcribedUntilMs: Math.round(done.untilSeconds * 1000) };
  }
}

module.exports = { readTranscriptView };
