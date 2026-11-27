// @ts-check
"use strict";
/**
 * Pure validator for the captions@1 format (ADR-021, EP-27.01): the words of a recording with their timing.
 * It is data for the caption render page (27.06), never markup. Times are ms on the output timeline.
 */
const { isObject, isUint, checkKeys, UNSAFE_TEXT_RE } = require("./video-schema-common");
const { checkStyle } = require("./video-captions-style");

/** @typedef {import("./video-schema-common").Issue} Issue */

const SCHEMA = "captions@1";
const MAX_WORDS = 50000;
const MAX_WORD_LENGTH = 40;
const LANGUAGE_RE = /^[a-z]{2}(-[A-Z]{2})?$/;
const POSITIONS = new Set(["top", "middle", "bottom"]);
const OVERLAP_TOLERANCE_MS = 50;

/** @param {Issue[]} errors @param {Record<string, unknown>} layout */
function checkLayout(errors, layout) {
  checkKeys(errors, layout, ["maxLines", "maxCharsPerLine", "position"], "layout");
  if (layout.maxLines !== undefined && layout.maxLines !== 1 && layout.maxLines !== 2) {
    errors.push({ path: "layout.maxLines", code: "invalid_max_lines", message: "maxLines must be 1 or 2" });
  }
  const chars = layout.maxCharsPerLine;
  if (chars !== undefined && !(isUint(chars) && /** @type {number} */ (chars) >= 8 && /** @type {number} */ (chars) <= 40)) {
    errors.push({ path: "layout.maxCharsPerLine", code: "invalid_max_chars", message: "maxCharsPerLine must be an integer between 8 and 40" });
  }
  if (layout.position !== undefined && !POSITIONS.has(/** @type {string} */ (layout.position))) {
    errors.push({ path: "layout.position", code: "invalid_position", message: "position must be top, middle or bottom" });
  }
}

/** @param {Issue[]} errors @param {Issue[]} warnings @param {unknown[]} words @param {number | null} durationMs */
function checkWords(errors, warnings, words, durationMs) {
  let previousStart = -1;
  let previousEnd = 0;
  words.forEach((word, i) => {
    const at = `words[${i}]`;
    if (!isObject(word)) {
      errors.push({ path: at, code: "invalid_word", message: "word must be an object" });
      return;
    }
    checkKeys(errors, word, ["text", "startMs", "endMs"], at);
    const text = word.text;
    if (typeof text !== "string" || !text.trim() || text.length > MAX_WORD_LENGTH) {
      errors.push({ path: `${at}.text`, code: "invalid_text", message: `text must be 1 to ${MAX_WORD_LENGTH} characters` });
    } else if (UNSAFE_TEXT_RE.test(text)) {
      errors.push({ path: `${at}.text`, code: "unsafe_text", message: "text contains markup or control characters" });
    }
    if (!isUint(word.startMs) || !isUint(word.endMs) || /** @type {number} */ (word.endMs) <= /** @type {number} */ (word.startMs)) {
      errors.push({ path: at, code: "invalid_range", message: "startMs and endMs must be integers in ms with endMs > startMs" });
      return;
    }
    const start = /** @type {number} */ (word.startMs);
    const end = /** @type {number} */ (word.endMs);
    if (start < previousStart) errors.push({ path: `${at}.startMs`, code: "time_not_increasing", message: "words must be ordered by startMs" });
    else if (previousEnd - start > OVERLAP_TOLERANCE_MS) warnings.push({ path: at, code: "word_overlap", message: `word starts ${previousEnd - start} ms before the previous one ends` });
    if (durationMs !== null && end > durationMs) errors.push({ path: `${at}.endMs`, code: "time_out_of_range", message: "word ends after the output video" });
    previousStart = start;
    previousEnd = Math.max(previousEnd, end);
  });
}

/**
 * Validates a captions@1 document.
 * @param {unknown} doc
 * @param {{ durationMs?: number }} [options] output duration, when known
 * @returns {{ ok: boolean, errors: Issue[], warnings: Issue[] }}
 */
function validateCaptions(doc, options = {}) {
  /** @type {Issue[]} */ const errors = [];
  /** @type {Issue[]} */ const warnings = [];
  if (!isObject(doc)) {
    errors.push({ path: "", code: "invalid_document", message: "document must be an object" });
    return { ok: false, errors, warnings };
  }
  checkKeys(errors, doc, ["schema", "language", "layout", "highlight", "style", "words"], "");
  if (doc.style !== undefined) checkStyle(errors, doc.style);
  if (doc.schema !== SCHEMA) errors.push({ path: "schema", code: "invalid_schema", message: `schema must be "${SCHEMA}"` });
  if (typeof doc.language !== "string" || !LANGUAGE_RE.test(doc.language)) {
    errors.push({ path: "language", code: "invalid_language", message: 'language must look like "pt" or "pt-BR"' });
  }
  if (doc.layout !== undefined) {
    if (isObject(doc.layout)) checkLayout(errors, doc.layout);
    else errors.push({ path: "layout", code: "invalid_layout", message: "layout must be an object" });
  }
  if (doc.highlight !== undefined && doc.highlight !== "word" && doc.highlight !== "none") {
    errors.push({ path: "highlight", code: "invalid_highlight", message: 'highlight must be "word" or "none"' });
  }
  if (!Array.isArray(doc.words) || doc.words.length === 0) {
    errors.push({ path: "words", code: "words_required", message: "words must be a non-empty array" });
  } else {
    if (doc.words.length > MAX_WORDS) errors.push({ path: "words", code: "too_many_words", message: `at most ${MAX_WORDS} words` });
    checkWords(errors, warnings, doc.words, Number.isFinite(options.durationMs) ? /** @type {number} */ (options.durationMs) : null);
  }
  return { ok: errors.length === 0, errors, warnings };
}

module.exports = { validateCaptions, SCHEMA, MAX_WORDS };
