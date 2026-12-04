// @ts-check
"use strict";
/**
 * video-script@2 (EP-30.16, contract in docs/features/video-do-zero/motion-2/motion-2-contracts.md section 2):
 * per scene a grammatical narration (what the voice reads), screen texts that point to a span of narration words,
 * an intent from a closed list, and a free direction note. The hash covers [id, intent, narration, screen] and not
 * the direction, so a person approves what is said and written. A video-script@1 is read as @2 without being rewritten.
 * Errors name the field path.
 */
const crypto = require("crypto");
const { plainTextProblem } = require("./video-scenes-schema.service");
const { spokenForm } = require("./video-narration-normalize.service");

const INTENTS = Object.freeze(["hook", "reveal", "enumerate", "contrast", "quantify", "emphasize", "transition-section", "demo", "cta"]);
const ROLES = Object.freeze(["focal", "secondary", "label", "background"]);
const MAX_NARRATION = 300;
const MAX_SCREEN_TEXT = 60;
const MAX_SCREEN_ITEMS = 6;
const MAX_DIRECTION = 200;
const ID_RE = /^[a-z0-9][a-z0-9-]{0,31}$/;

class LineError extends Error {
  /** @param {string} code @param {string} message */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** @param {string} text @returns {number} how many words the narration has, as the voice and the aligner split it */
const wordCount = (text) => text.split(/\s+/).filter(Boolean).length;

/** @param {unknown} v @returns {string} text trimmed, internal whitespace collapsed */
const clean = (v) => String(v ?? "").trim().replace(/\s+/g, " ");

/**
 * @param {any[]} lines lines of a video-script@2, already clean
 * @returns {string} 12 hex chars of the sha256 of [id, intent, narration, screen] per line (direction is not part of it)
 */
function hashLinesV2(lines) {
  const body = lines.map((l) => [l.id, l.intent ?? null, l.narration, (l.screen || []).map((/** @type {any} */ s) => [s.text, s.span, s.role])]);
  return crypto.createHash("sha256").update(JSON.stringify(body)).digest("hex").slice(0, 12);
}

/**
 * Validates one proposed line. The narration stays as written (what the person approves and the hash covers); the spoken
 * form is derived from it into `spoken`, and the spans stay over the written words.
 * @param {any} line @param {number} i position in the script, for the error path @returns {object} the clean line
 */
function validateLineV2(line, i) {
  const at = `lines[${i}]`;
  if (!line || typeof line.id !== "string" || !ID_RE.test(line.id)) throw new LineError("line_id_invalid", `${at}.id must be lowercase letters, digits and dashes`);
  const nar = plainTextProblem(line.narration, MAX_NARRATION);
  if (nar) throw new LineError("line_narration_invalid", `${at}.narration: ${nar.message}`);
  if (line.intent !== undefined && line.intent !== null && !INTENTS.includes(line.intent)) throw new LineError("line_intent_invalid", `${at}.intent must be one of: ${INTENTS.join(", ")}`);
  if (line.direction !== undefined && line.direction !== null) {
    const d = plainTextProblem(line.direction, MAX_DIRECTION);
    if (d) throw new LineError("line_direction_invalid", `${at}.direction: ${d.message}`);
  }
  const screen = line.screen === undefined ? [] : line.screen;
  if (!Array.isArray(screen) || screen.length > MAX_SCREEN_ITEMS) throw new LineError("line_screen_invalid", `${at}.screen must be a list of at most ${MAX_SCREEN_ITEMS} texts`);
  const raw = clean(line.narration);
  const { spoken } = spokenForm(raw);
  if (!spoken) throw new LineError("line_narration_invalid", `${at}.narration: must have words`);
  if (spoken.length > MAX_NARRATION) throw new LineError("line_narration_invalid", `${at}.narration: has ${spoken.length} characters once numbers are written out; the limit is ${MAX_NARRATION}`);
  const words = wordCount(raw);
  const cleanScreen = screen.map((/** @type {any} */ s, k) => {
    const sp = `${at}.screen[${k}]`;
    const t = plainTextProblem(s && s.text, MAX_SCREEN_TEXT);
    if (t) throw new LineError("screen_text_invalid", `${sp}.text: ${t.message}`);
    const span = s.span === undefined ? [0, words - 1] : s.span;
    if (!Array.isArray(span) || span.length !== 2 || !span.every((/** @type {unknown} */ n) => Number.isInteger(n)) || span[0] < 0 || span[1] < span[0] || span[1] >= words) {
      throw new LineError("screen_span_invalid", `${sp}.span must be [i, j] with 0 <= i <= j < ${words} (the narration has ${words} words)`);
    }
    const role = s.role === undefined || s.role === null ? "secondary" : s.role;
    if (!ROLES.includes(role)) throw new LineError("screen_role_invalid", `${sp}.role must be one of: ${ROLES.join(", ")}`);
    return { text: clean(s.text), span: [span[0], span[1]], role };
  });
  return { id: line.id, intent: line.intent ?? null, narration: raw, spoken, screen: cleanScreen, direction: line.direction ? clean(line.direction) : "" };
}

/**
 * Validates and cleans the lines of a video-script@2 proposal.
 * @param {unknown[]} lines @returns {any[]}
 */
function validateLinesV2(lines) {
  const seen = new Set();
  return lines.map((l, i) => {
    const line = validateLineV2(l, i);
    if (seen.has(line.id)) throw new LineError("line_id_duplicate", `lines[${i}].id "${line.id}" is used twice`);
    seen.add(line.id);
    return line;
  });
}

/**
 * Reads a stored script as video-script@2. A @1 script becomes narration = text, one screen text over all the words,
 * intent null; the stored file and its hash are not touched. A @2 script gets `spoken` recomputed from each narration
 * (a pure function of it, so a stored or hand-edited `spoken` never wins; files without it read the same).
 * @param {any} script the stored script or null @returns {any} the @2 view, with `source` set to the stored schema, or null
 */
function toV2(script) {
  if (!script) return null;
  if (script.schema === "video-script@2") {
    const lines = (script.lines || []).map((/** @type {any} */ l) => ({ ...l, spoken: spokenForm(String(l.narration ?? "")).spoken }));
    return { ...script, lines, source: "video-script@2" };
  }
  const lines = (script.lines || []).map((/** @type {any} */ l) => {
    const text = clean(l.text);
    const n = wordCount(text);
    return { id: l.id, intent: null, narration: text, screen: [{ text, span: [0, Math.max(0, n - 1)], role: "focal" }], direction: "" };
  });
  return { ...script, schema: "video-script@2", lines, source: "video-script@1" };
}

module.exports = { INTENTS, ROLES, LineError, hashLinesV2, validateLinesV2, validateLineV2, toV2, wordCount };
