// @ts-check
"use strict";
/**
 * EP-35.05: how much the person moved a suggested clip. Pure functions over the clip list (`video-clips@1`). The
 * adjustment is derived from the proposed span the suggestion keeps and the clip's current span, so there is no second
 * copy to drift. Only accepted clips count: a pending suggestion has not been judged yet. Nothing here leaves the machine.
 */

/** @typedef {import("./video-clips.service").Clip} Clip */
/** @typedef {{ startMs: number, endMs: number, lengthMs: number }} Adjustment signed shifts: positive start = later, positive end = later, positive length = longer */

/** @param {number[]} xs @returns {number} */
function median(xs) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

/** @param {Clip} clip @returns {Adjustment | null} null when the clip has no proposed span (manual, or saved before EP-35.05) */
function adjustmentOf(clip) {
  const s = clip.suggestion;
  if (clip.origin !== "suggested" || !s || s.proposedStartMs === undefined || s.proposedEndMs === undefined) return null;
  const startMs = clip.startMs - s.proposedStartMs, endMs = clip.endMs - s.proposedEndMs;
  return { startMs, endMs, lengthMs: endMs - startMs };
}

/**
 * One row per engine and model, over the accepted suggested clips.
 * @param {Clip[]} items
 * @returns {{ engine: string, model: string, accepted: number, unknown: number, unchanged: number, unchangedShare: number, medianStartMs: number, medianEndMs: number, longer: number, shorter: number }[]}
 */
function summarizeByModel(items) {
  /** @type {Map<string, { engine: string, model: string, adj: Adjustment[], unknown: number }>} */ const rows = new Map();
  for (const c of items) {
    if (c.origin !== "suggested" || c.state !== "accepted" || !c.suggestion) continue;
    const { engine, model } = c.suggestion, key = `${engine}:${model}`;
    const row = rows.get(key) ?? { engine, model, adj: [], unknown: 0 };
    rows.set(key, row);
    const a = adjustmentOf(c);
    if (a) row.adj.push(a); else row.unknown++;
  }
  return [...rows.values()].map(({ engine, model, adj, unknown }) => {
    const unchanged = adj.filter((a) => a.startMs === 0 && a.endMs === 0).length;
    return {
      engine, model, accepted: adj.length + unknown, unknown, unchanged,
      unchangedShare: adj.length ? unchanged / adj.length : 0,
      medianStartMs: median(adj.map((a) => a.startMs)), medianEndMs: median(adj.map((a) => a.endMs)),
      longer: adj.filter((a) => a.lengthMs > 0).length, shorter: adj.filter((a) => a.lengthMs < 0).length,
    };
  });
}

/**
 * Recent proposed-to-approved pairs, in seconds, to show the engine what the person prefers. Times only, never text.
 * Without `consent === true` the answer is empty (EP-35.05 CP-05).
 * @param {Clip[]} items @param {{ consent?: boolean, max?: number }} [options]
 * @returns {{ proposed: [number, number], approved: [number, number] }[]}
 */
function pickExamples(items, { consent = false, max = 3 } = {}) {
  if (consent !== true) return [];
  const pairs = [];
  for (const c of items) {
    const s = c.suggestion;
    if (c.state !== "accepted" || !s || !adjustmentOf(c)) continue;
    pairs.push({ proposed: /** @type {[number, number]} */ ([Math.round(Number(s.proposedStartMs) / 1000), Math.round(Number(s.proposedEndMs) / 1000)]), approved: /** @type {[number, number]} */ ([Math.round(c.startMs / 1000), Math.round(c.endMs / 1000)]) });
  }
  return pairs.slice(-Math.max(0, max));
}

module.exports = { adjustmentOf, summarizeByModel, pickExamples };
