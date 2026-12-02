// @ts-check
"use strict";
/**
 * Start of a suggested clip with its premise (EP-35.03). The engine says where the question or premise begins
 * (`premiseMs`); without it, a clip that opens on a loose connective ("entao isso significa...") is pulled back to the
 * sentence before. The pull back is limited (60 s by default); the length cap is applied afterwards by the selection
 * (the end yields), so this module only moves the start, always onto a word start.
 */

const MAX_PULLBACK_MS = 60 * 1000;
const MAX_STEPS = 3; // sentences walked back looking for a start that is not a connective
const GAP_MS = 1200; // a pause this long ends a sentence, the same as the lines of the prompt
const SENTENCE_END = /[.!?]$/;
/** Words that cannot open a clip: they point at something said before (no accents, lower case). */
const LOOSE_OPENERS = new Set(["entao", "isso", "isto", "ele", "ela", "eles", "elas", "mas", "e", "ai", "pois", "porque", "aquilo", "esse", "essa"]);

/** @typedef {{ startMs: number, endMs: number, text: string }} Word */

/** @param {string} text */
const normal = (text) => text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");

/** Index of the word whose start is nearest to `ms`. @param {Word[]} words @param {number} ms */
function nearestIndex(words, ms) {
  let best = 0;
  for (let i = 1; i < words.length; i++) if (Math.abs(words[i].startMs - ms) < Math.abs(words[best].startMs - ms)) best = i;
  return best;
}

/** @param {Word[]} words @param {number} i */
const opensSentence = (words, i) => i === 0 || SENTENCE_END.test(words[i - 1].text) || words[i].startMs - words[i - 1].endMs > GAP_MS;

/** Index of the word that opens the sentence at or before `i`. @param {Word[]} words @param {number} i */
function sentenceStart(words, i) {
  let k = i;
  while (k > 0 && !opensSentence(words, k)) k--;
  return k;
}

/**
 * Where the clip should start, in ms, or null when it should stay where it is.
 * @param {{ startMs: number, premiseMs?: number }} c @param {Word[]} words ordered by start
 * @param {number} maxPullbackMs
 */
function premiseStart(c, words, maxPullbackMs) {
  const p = c.premiseMs;
  if (typeof p === "number" && Number.isFinite(p) && p >= 0 && p < c.startMs && c.startMs - p <= maxPullbackMs) {
    return words[nearestIndex(words, p)].startMs;
  }
  let i = nearestIndex(words, c.startMs);
  if (!LOOSE_OPENERS.has(normal(words[i].text))) return null;
  for (let step = 0; step < MAX_STEPS && LOOSE_OPENERS.has(normal(words[i].text)); step++) {
    const s = sentenceStart(words, i);
    i = s < i ? s : sentenceStart(words, Math.max(0, i - 1));
    if (i === 0) break;
  }
  return words[i].startMs;
}

/**
 * Moves the start back to the premise. Returns the candidate unchanged when there is nothing to do.
 * @template {{ startMs: number, premiseMs?: number }} T
 * @param {T} candidate @param {Word[]} words ordered by start @param {{ maxPullbackMs?: number }} [options]
 * @returns {T} with `startMs` moved and `premiseMs` removed
 */
function pullBackToPremise(candidate, words, { maxPullbackMs = MAX_PULLBACK_MS } = {}) {
  const { premiseMs, ...rest } = candidate;
  if (!words.length) return /** @type {T} */ (rest);
  const target = premiseStart(candidate, words, maxPullbackMs);
  const back = target === null ? 0 : candidate.startMs - target;
  if (target === null || back <= 0 || back > maxPullbackMs) return /** @type {T} */ (rest);
  return /** @type {T} */ ({ ...rest, startMs: target });
}

module.exports = { pullBackToPremise, MAX_PULLBACK_MS };
