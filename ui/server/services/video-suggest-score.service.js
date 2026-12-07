// @ts-check
"use strict";
/**
 * EP-35.06: the Content Score is computed here from six grades the model gives, never taken from the model
 * (`knowledge/video-intelligence/protocols/editorial-scoring.md`). The engine reads text only, so the visual-impact
 * grade is capped and the clip always asks for a visual check.
 */

/** Answer key -> label in the reason, weight (sum 1). */
const INDICATORS = /** @type {const} */ ([
  ["surpresa", "Surpresa", 0.2], ["impacto_visual", "Impacto visual", 0.2], ["narrativa", "Narrativa", 0.15],
  ["raridade", "Raridade", 0.15], ["compartilhamento", "Compartilhamento", 0.15], ["busca", "Busca", 0.15],
]);
const VISUAL_CAP = 6;
const VISUAL_FLAG = "VALIDACAO VISUAL NECESSARIA";

/** @param {number} score @returns {"P0" | "P1" | "P2" | "P3"} */
function priorityOf(score) {
  return score >= 8 ? "P0" : score >= 6 ? "P1" : score >= 4 ? "P2" : "P3";
}

/**
 * @param {unknown} raw the `notas` object of the answer
 * @returns {{ score: number, priority: "P0" | "P1" | "P2" | "P3", grades: number[], note: string } | null} null unless all six grades are numbers from 0 to 10
 */
function scoreFrom(raw) {
  if (!raw || typeof raw !== "object") return null;
  const grades = [];
  for (const [key] of INDICATORS) {
    const n = /** @type {any} */ (raw)[key];
    if (typeof n !== "number" || !Number.isFinite(n) || n < 0 || n > 10) return null;
    grades.push(key === "impacto_visual" ? Math.min(n, VISUAL_CAP) : n);
  }
  const score = Math.round(INDICATORS.reduce((sum, [, , w], i) => sum + grades[i] * w, 0) * 10) / 10;
  const priority = priorityOf(score);
  const shown = INDICATORS.map(([, label], i) => `${label} ${grades[i]}`).join(", ");
  return { score, priority, grades, note: `Notas: ${shown}. ${priority}. ${VISUAL_FLAG}.` };
}

module.exports = { scoreFrom, priorityOf, INDICATORS, VISUAL_CAP, VISUAL_FLAG };
