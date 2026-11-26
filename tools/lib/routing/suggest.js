// @ts-check
"use strict";
// Combo suggestion driven by the routing matrix. Same shape as suggestCombo (combo-map.js) plus the tier, so the
// HIA router can use it as a drop-in. An executor that is not a 9Router combo ("current session", shell, a tool)
// maps to the general combo, which combo-routing.js treats as "keep the model the user picked".
// Any failure falls back to the keyword map: routing must never break a chat turn.
const { GENERAL_COMBO, suggestCombo } = require("../hia/combo-map");
const { route, loadMatrix } = require("./matrix");

const PROVIDER = "9router";
/** @type {any} */
let cached = null;

/** @param {string} prompt */
function suggestRouted(prompt) {
  try {
    cached = cached || loadMatrix();
    const r = route(prompt, { matrix: cached });
    const isCombo = r.executor.startsWith("harness-");
    const combo = isCombo ? r.executor : GENERAL_COMBO;
    return { type: r.type, combo, modelRef: `${PROVIDER}/${combo}`, source: isCombo ? "matrix" : "default", tier: r.tier };
  } catch {
    return { ...suggestCombo(prompt), tier: "" };
  }
}

/** Test helper: forget the loaded matrix. */
const resetMatrixCache = () => { cached = null; };

module.exports = { suggestRouted, resetMatrixCache };
