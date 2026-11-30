// @ts-check
"use strict";
/**
 * Limits of the recorded SOURCE video (EP-28.07). The output limit stays in `limits.js`; a source may be hours long
 * because only the audio is transcribed and the render cuts it down. Invalid or too-high values fall back to the
 * default (12 h, equal to the ceiling since 2026-11-30: a real 9 h live was refused by the old 8 h default) and produce a warning that names the variable and its ceiling.
 */

const DEFAULT_SOURCE_SECONDS = 12 * 60 * 60;
const CEILING_SOURCE_SECONDS = 12 * 60 * 60;
const DEFAULT_SOURCE_MB = 8192;
const CEILING_SOURCE_MB = 65536;
const MB = 1024 * 1024;

/**
 * @param {Record<string, string | undefined>} env @param {string} name
 * @param {number} fallback @param {number} ceiling @param {string} unit text for the warning, e.g. "12 h"
 * @param {string[]} warnings
 */
function readLimit(env, name, fallback, ceiling, unit, warnings) {
  const raw = env[name];
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    warnings.push(`${name} invalida ("${String(raw).slice(0, 40)}"); usando o padrao. O valor deve ser um numero positivo, no maximo ${unit}.`);
    return fallback;
  }
  if (value > ceiling) {
    warnings.push(`${name} acima do teto de ${unit}; usando o padrao.`);
    return fallback;
  }
  return value;
}

/**
 * HARNESS_VIDEO_MAX_SOURCE_S (default 12 h, equal to the ceiling) and HARNESS_VIDEO_MAX_SOURCE_MB (default 8192, ceiling 65536).
 * @param {Record<string, string | undefined>} [env]
 * @returns {{ maxDurationMs: number, maxBytes: number, warnings: string[] }}
 */
function sourceLimits(env = process.env) {
  /** @type {string[]} */ const warnings = [];
  const seconds = readLimit(env, "HARNESS_VIDEO_MAX_SOURCE_S", DEFAULT_SOURCE_SECONDS, CEILING_SOURCE_SECONDS, "12 h", warnings);
  const megabytes = readLimit(env, "HARNESS_VIDEO_MAX_SOURCE_MB", DEFAULT_SOURCE_MB, CEILING_SOURCE_MB, "65536 MB", warnings);
  return { maxDurationMs: Math.round(seconds * 1000), maxBytes: Math.round(megabytes * MB), warnings };
}

/** @type {Set<string>} */
const logged = new Set();

/** Logs each configuration warning once per process. @param {string[]} warnings */
function logSourceWarningsOnce(warnings) {
  for (const message of warnings) {
    if (logged.has(message)) continue;
    logged.add(message);
    console.warn(`[video] ${message}`);
  }
}

module.exports = {
  sourceLimits, logSourceWarningsOnce,
  DEFAULT_SOURCE_SECONDS, CEILING_SOURCE_SECONDS, DEFAULT_SOURCE_MB, CEILING_SOURCE_MB,
};
