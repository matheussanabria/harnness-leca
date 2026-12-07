// @ts-check
"use strict";
/**
 * Pure validator for the video-edit@1 format (ADR-021, EP-27.01).
 * No I/O: the caller may pass the probed source duration and the duration limit.
 * All times are milliseconds on the OUTPUT timeline (after cuts), except cuts.keep, which is on the source timeline.
 */
const { isObject, isUint, checkKeys, checkRelPath, checkSize, ID_RE } = require("./video-schema-common");
const { cropKeysProblem } = require("./video-crop-keys.service");
const { facecamProblem } = require("./video-facecam.service");
const { viewProblem } = require("./video-view.service");

/** @typedef {import("./video-schema-common").Issue} Issue */

const SCHEMA = "video-edit@1";
const FPS = new Set([24, 30, 60]);
const DEFAULT_MAX_DURATION_MS = 1800000;
const ABSOLUTE_MAX_DURATION_MS = 6 * 60 * 60 * 1000;
const MAX_KEEP = 1000;
const MAX_OVERLAYS = 100;
const SOURCE_EXT = [".mp4", ".mov", ".mkv", ".webm"];
const MUSIC_EXT = [".mp3", ".wav", ".m4a", ".ogg"];
const TOP_KEYS = ["schema", "fps", "size", "source", "fit", "cropX", "cropKeys", "view", "facecam", "cuts", "captions", "overlays", "music", "style"];

/** @param {Issue[]} errors @param {Record<string, unknown>} cuts @param {number | null} sourceMs */
function checkCuts(errors, cuts, sourceMs) {
  checkKeys(errors, cuts, ["mode", "minPauseMs", "padMs", "keep"], "cuts");
  if (cuts.mode !== "auto-silence" && cuts.mode !== "manual") {
    errors.push({ path: "cuts.mode", code: "invalid_cut_mode", message: 'cuts.mode must be "auto-silence" or "manual"' });
    return null;
  }
  if (cuts.minPauseMs !== undefined && !(isUint(cuts.minPauseMs) && /** @type {number} */ (cuts.minPauseMs) >= 100 && /** @type {number} */ (cuts.minPauseMs) <= 5000)) {
    errors.push({ path: "cuts.minPauseMs", code: "invalid_pause", message: "minPauseMs must be an integer between 100 and 5000" });
  }
  if (cuts.padMs !== undefined && !(isUint(cuts.padMs) && /** @type {number} */ (cuts.padMs) <= 500)) {
    errors.push({ path: "cuts.padMs", code: "invalid_pad", message: "padMs must be an integer between 0 and 500" });
  }
  if (cuts.mode === "auto-silence") {
    if (cuts.keep !== undefined) errors.push({ path: "cuts.keep", code: "keep_not_allowed", message: "keep is only valid in manual mode" });
    return sourceMs; // upper bound: auto-silence never makes the video longer
  }
  const keep = cuts.keep;
  if (!Array.isArray(keep) || keep.length === 0) {
    errors.push({ path: "cuts.keep", code: "keep_required", message: "manual mode needs a non-empty keep array" });
    return null;
  }
  if (keep.length > MAX_KEEP) errors.push({ path: "cuts.keep", code: "too_many_segments", message: `at most ${MAX_KEEP} segments` });
  let previousEnd = 0;
  let total = 0;
  keep.forEach((seg, i) => {
    const at = `cuts.keep[${i}]`;
    if (!isObject(seg) || !isUint(seg.from) || !isUint(seg.to) || /** @type {number} */ (seg.to) <= /** @type {number} */ (seg.from)) {
      errors.push({ path: at, code: "invalid_segment", message: "segment must be { from, to } integers in ms with to > from" });
      return;
    }
    const from = /** @type {number} */ (seg.from);
    const to = /** @type {number} */ (seg.to);
    checkKeys(errors, seg, ["from", "to"], at);
    if (from < previousEnd) errors.push({ path: at, code: "segments_overlap", message: "segments must be ordered and must not overlap" });
    if (sourceMs !== null && to > sourceMs) errors.push({ path: at, code: "segment_beyond_source", message: "segment ends after the source video" });
    previousEnd = to;
    total += to - from;
  });
  return total;
}

/** @param {Issue[]} errors @param {unknown} captions */
function checkCaptions(errors, captions) {
  if (!isObject(captions)) {
    errors.push({ path: "captions", code: "invalid_captions", message: "captions must be an object" });
    return;
  }
  checkKeys(errors, captions, ["mode", "file", "maxLines", "safeArea"], "captions");
  if (captions.mode !== "word" && captions.mode !== "off") {
    errors.push({ path: "captions.mode", code: "invalid_caption_mode", message: 'captions.mode must be "word" or "off"' });
  }
  if (captions.mode === "word") checkRelPath(errors, captions.file, "captions.file", [".json"]);
  if (captions.maxLines !== undefined && captions.maxLines !== 1 && captions.maxLines !== 2) {
    errors.push({ path: "captions.maxLines", code: "invalid_max_lines", message: "maxLines must be 1 or 2" });
  }
  if (captions.safeArea !== undefined && typeof captions.safeArea !== "boolean") {
    errors.push({ path: "captions.safeArea", code: "invalid_safe_area", message: "safeArea must be a boolean" });
  }
}

/** @param {Issue[]} errors @param {unknown} overlays @param {number | null} outputMs */
function checkOverlays(errors, overlays, outputMs) {
  if (!Array.isArray(overlays)) {
    errors.push({ path: "overlays", code: "invalid_overlays", message: "overlays must be an array" });
    return;
  }
  if (overlays.length > MAX_OVERLAYS) errors.push({ path: "overlays", code: "too_many_overlays", message: `at most ${MAX_OVERLAYS} overlays` });
  overlays.forEach((item, i) => {
    const at = `overlays[${i}]`;
    if (!isObject(item)) {
      errors.push({ path: at, code: "invalid_overlay", message: "overlay must be an object" });
      return;
    }
    checkKeys(errors, item, ["from", "to", "screen"], at);
    if (!isUint(item.from) || !isUint(item.to) || /** @type {number} */ (item.to) <= /** @type {number} */ (item.from)) {
      errors.push({ path: at, code: "invalid_range", message: "overlay needs from and to in ms, integers, with to > from" });
    } else if (outputMs !== null && /** @type {number} */ (item.to) > outputMs) {
      errors.push({ path: `${at}.to`, code: "time_out_of_range", message: "overlay ends after the output video" });
    }
    if (typeof item.screen !== "string" || !ID_RE.test(item.screen)) {
      errors.push({ path: `${at}.screen`, code: "invalid_screen", message: "screen must be an Atelier screen id" });
    }
  });
}

/** @param {Issue[]} errors @param {unknown} music */
function checkMusic(errors, music) {
  if (!isObject(music)) {
    errors.push({ path: "music", code: "invalid_music", message: "music must be an object" });
    return;
  }
  checkKeys(errors, music, ["file", "gainDb"], "music");
  checkRelPath(errors, music.file, "music.file", MUSIC_EXT);
  if (typeof music.gainDb !== "number" || !Number.isFinite(music.gainDb) || music.gainDb < -60 || music.gainDb > 0) {
    errors.push({ path: "music.gainDb", code: "invalid_gain", message: "gainDb must be a number between -60 and 0" });
  }
}

/**
 * Validates a video-edit@1 document.
 * @param {unknown} doc
 * @param {{ maxDurationMs?: number, sourceDurationMs?: number }} [options]
 *   maxDurationMs is the configurable output limit (default 1800000, never above 6 h); sourceDurationMs comes from the probe
 * @returns {{ ok: boolean, errors: Issue[], warnings: Issue[], outputDurationMs: number | null }}
 */
function validateVideoEdit(doc, options = {}) {
  /** @type {Issue[]} */ const errors = [];
  /** @type {Issue[]} */ const warnings = [];
  if (!isObject(doc)) {
    errors.push({ path: "", code: "invalid_document", message: "document must be an object" });
    return { ok: false, errors, warnings, outputDurationMs: null };
  }
  const limit = Math.min(options.maxDurationMs ?? DEFAULT_MAX_DURATION_MS, ABSOLUTE_MAX_DURATION_MS);
  const sourceMs = Number.isFinite(options.sourceDurationMs) ? /** @type {number} */ (options.sourceDurationMs) : null;
  checkKeys(errors, doc, TOP_KEYS, "");
  if (doc.schema !== SCHEMA) errors.push({ path: "schema", code: "invalid_schema", message: `schema must be "${SCHEMA}"` });
  if (!FPS.has(/** @type {number} */ (doc.fps))) errors.push({ path: "fps", code: "invalid_fps", message: "fps must be 24, 30 or 60" });
  checkSize(errors, doc.size, "size");
  checkRelPath(errors, doc.source, "source", SOURCE_EXT);
  if (doc.fit !== undefined && doc.fit !== "cover" && doc.fit !== "contain") {
    errors.push({ path: "fit", code: "invalid_fit", message: 'fit must be "cover" (crop) or "contain" (bars)' });
  }
  if (doc.cropX !== undefined && !(typeof doc.cropX === "number" && doc.cropX >= 0 && doc.cropX <= 1)) {
    errors.push({ path: "cropX", code: "invalid_crop", message: "cropX must be a number from 0 (left) to 1 (right)" });
  }
  /** @type {number | null} */ let outputMs = sourceMs;
  if (doc.cuts !== undefined) {
    if (isObject(doc.cuts)) outputMs = checkCuts(errors, doc.cuts, sourceMs);
    else errors.push({ path: "cuts", code: "invalid_cuts", message: "cuts must be an object" });
  }
  if (outputMs !== null && outputMs > limit) {
    errors.push({ path: "cuts", code: "duration_too_long", message: `output would be ${outputMs} ms; the limit is ${limit} ms` });
  }
  if (doc.cropKeys !== undefined) {
    const why = cropKeysProblem(doc.cropKeys, outputMs ?? Number.MAX_SAFE_INTEGER);
    if (why) errors.push({ path: "cropKeys", code: "invalid_crop_keys", message: why });
  }
  if (doc.view !== undefined) {
    const why = viewProblem(doc.view);
    if (why) errors.push({ path: "view", code: "invalid_view", message: why });
  }
  if (doc.facecam !== undefined) {
    const why = facecamProblem(doc.facecam);
    if (why) errors.push({ path: "facecam", code: "invalid_facecam", message: why });
  }
  if (doc.captions !== undefined) checkCaptions(errors, doc.captions);
  if (doc.overlays !== undefined) checkOverlays(errors, doc.overlays, outputMs);
  if (doc.music !== undefined) checkMusic(errors, doc.music);
  if (doc.style !== undefined) checkRelPath(errors, doc.style, "style", [".json"]);
  return { ok: errors.length === 0, errors, warnings, outputDurationMs: outputMs };
}

module.exports = { validateVideoEdit, SCHEMA, FPS, DEFAULT_MAX_DURATION_MS, ABSOLUTE_MAX_DURATION_MS, MAX_KEEP, MAX_OVERLAYS };
