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

// Fixed texts the UI prepends to a prompt (carousel editor rules and reminder). Their own words ("layout",
// "testes", "português correto") must not decide the class; both end with this sentence.
const EDITOR_PREAMBLE = /^(Você está no editor de Carrosséis|Lembrete do editor de Carrosséis)/;
const PREAMBLE_END = "responda sem o bloco.";

/** Drops a known editor preamble so only the user's own request is classified. @param {string} prompt */
function stripEditorPreamble(prompt) {
  const text = String(prompt || "").trimStart();
  if (!EDITOR_PREAMBLE.test(text)) return String(prompt || "");
  const end = text.lastIndexOf(PREAMBLE_END);
  return end < 0 ? "" : text.slice(end + PREAMBLE_END.length);
}

/** @param {string} prompt */
function suggestRouted(prompt) {
  try {
    cached = cached || loadMatrix();
    const r = route(stripEditorPreamble(prompt), { matrix: cached });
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
