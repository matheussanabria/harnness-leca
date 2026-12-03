// @ts-check
"use strict";
/**
 * Pure: times a screen text by the `span` of narration words it follows (EP-30.16). The text shows during the
 * time of the words span[0]..span[1], whatever its own wording, so a caption may differ from what is said and stay in sync.
 * A caption of several words reveals them across the span, in order.
 */

/**
 * @param {{ t0: number, t1: number }[]} words timed narration words (timing@1 words, manual marks included)
 * @param {[number, number]} span first and last narration word, from 0
 * @returns {{ startMs: number, endMs: number } | null} the window the text is on screen, or null without words
 */
function spanWindow(words, span) {
  if (!words.length) return null;
  const a = Math.min(Math.max(span[0], 0), words.length - 1);
  const b = Math.min(Math.max(span[1], a), words.length - 1);
  return { startMs: words[a].t0, endMs: Math.max(words[b].t1, words[a].t0) };
}

/**
 * @param {{ t0: number, t1: number }[]} words timed narration words
 * @param {[number, number]} span first and last narration word
 * @param {number} captionWords how many words the caption has
 * @returns {number[]} start (ms) of each caption word: the first at the start of span[0], the rest spread over the span's words
 */
function captionWordTimes(words, span, captionWords) {
  if (!words.length || captionWords < 1) return [];
  const a = Math.min(Math.max(span[0], 0), words.length - 1);
  const b = Math.min(Math.max(span[1], a), words.length - 1);
  const n = b - a + 1;
  /** @type {number[]} */ const out = [];
  for (let k = 0; k < captionWords; k += 1) {
    const t = words[a + Math.floor((k * n) / captionWords)].t0;
    out.push(out.length ? Math.max(t, out[out.length - 1]) : t);
  }
  return out;
}

module.exports = { spanWindow, captionWordTimes };
