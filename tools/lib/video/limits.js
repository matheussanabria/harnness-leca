// @ts-check
"use strict";
/** Configurable limit of the output duration (ADR-021 decision 5): 30 min by default, never above 6 hours. */

const DEFAULT_SECONDS = 1800;
const ABSOLUTE_SECONDS = 6 * 60 * 60;

/** HARNESS_VIDEO_MAX_DURATION_S in milliseconds. @param {Record<string, string | undefined>} [env] */
function maxOutputMs(env = process.env) {
  const seconds = Number(env.HARNESS_VIDEO_MAX_DURATION_S);
  const chosen = Number.isFinite(seconds) && seconds > 0 ? seconds : DEFAULT_SECONDS;
  return Math.round(Math.min(chosen, ABSOLUTE_SECONDS) * 1000);
}

module.exports = { maxOutputMs, DEFAULT_SECONDS, ABSOLUTE_SECONDS };
