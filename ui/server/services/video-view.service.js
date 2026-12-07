// @ts-check
"use strict";
/**
 * Visible width of the vertical (EP-37.07): the fraction of the picture width that appears in the 9:16 output, from the
 * full 9:16 frame of a 16:9 picture (0.32) to the whole width (1). One rule for the clip list, the render request and
 * the video-edit contract.
 */
const MIN_VIEW = 0.32;
const MAX_VIEW = 1;

/** @param {unknown} v @returns {string | null} why `view` is not valid, null when it is */
function viewProblem(v) {
  if (typeof v !== "number" || !Number.isFinite(v) || v < MIN_VIEW || v > MAX_VIEW) return `view precisa ser um numero de ${MIN_VIEW} a ${MAX_VIEW} (fracao da largura que aparece).`;
  return null;
}

module.exports = { MIN_VIEW, MAX_VIEW, viewProblem };
