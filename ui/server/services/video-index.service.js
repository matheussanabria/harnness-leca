// @ts-check
"use strict";
/**
 * Index of a transcription by time (EP-28.02): sentences and pauses, so the next stories can find a place to cut
 * without reading every word again. Pure; the file is `trabalho/indice.json` (`video-index@1`).
 */

const SENTENCE_END = /[.!?…]["')\]]*$/;
const BREAK_PAUSE_MS = 700; // a pause this long also ends a sentence
const PAUSE_MS = 400;

/** @typedef {{ text: string, startMs: number, endMs: number }} Word */

/**
 * @param {Word[]} words ordered by start
 * @returns {{ schema: "video-index@1", sentences: { startMs: number, endMs: number, text: string, firstWord: number, lastWord: number }[], pauses: { startMs: number, endMs: number }[] }}
 */
function buildIndex(words) {
  /** @type {{ startMs: number, endMs: number, text: string, firstWord: number, lastWord: number }[]} */ const sentences = [];
  /** @type {{ startMs: number, endMs: number }[]} */ const pauses = [];
  let first = 0;
  let spokenUntil = 0;
  const close = (/** @type {number} */ last) => {
    const parts = words.slice(first, last + 1);
    if (!parts.length) return;
    sentences.push({ startMs: parts[0].startMs, endMs: Math.max(...parts.map((w) => w.endMs)), text: parts.map((w) => w.text).join(" "), firstWord: first, lastWord: last });
    first = last + 1;
  };
  words.forEach((word, i) => {
    const gap = i === 0 ? 0 : word.startMs - spokenUntil;
    if (gap >= PAUSE_MS) pauses.push({ startMs: spokenUntil, endMs: word.startMs });
    if (i > first && gap >= BREAK_PAUSE_MS) close(i - 1);
    spokenUntil = Math.max(spokenUntil, word.endMs);
    if (SENTENCE_END.test(word.text)) close(i);
  });
  close(words.length - 1);
  return { schema: "video-index@1", sentences, pauses };
}

module.exports = { buildIndex, BREAK_PAUSE_MS, PAUSE_MS };
