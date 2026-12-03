// @ts-check
"use strict";
/**
 * Duration of a video-scenes@2 scene (EP-30.17): `dur` when the scene has one, else the reading time of the narration of
 * its approved line. One place, so the validator (60 s total, sfx range) and the compiler agree on a scene without `dur`.
 */
const DEFAULT_WORD_MS = 330;
const MIN_ESTIMATE_MS = 2000;
const MAX_ESTIMATE_MS = 10000;
const NO_LINE_WORDS = 6;

/** @param {any} scene @param {any} line the approved script line of the scene, or null @returns {number} ms */
function durationOf(scene, line) {
  if (Number.isInteger(scene.dur)) return scene.dur;
  const words = line ? String(line.narration || "").split(/\s+/).filter(Boolean).length : NO_LINE_WORDS;
  return Math.min(MAX_ESTIMATE_MS, Math.max(MIN_ESTIMATE_MS, Math.ceil((900 + words * DEFAULT_WORD_MS) / 100) * 100));
}

module.exports = { durationOf };
