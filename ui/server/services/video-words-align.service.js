// @ts-check
"use strict";
/**
 * Pure: matches the words a transcription recognised to the words of the script, by order (EP-30.08, ADR-024).
 * The script is known, so a recognition error (a substituted, missing or extra word) must not move the captions:
 * every script word gets a start and end, taken from the recognised word it lines up with, or interpolated.
 */

/** @param {string} w */
const norm = (w) => w.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");

/** @param {string} text @returns {string[]} the words of a spoken text, as the caption splits them */
const scriptWords = (text) => text.split(/\s+/).filter(Boolean);

/**
 * @param {string[]} script words of the script
 * @param {{ text: string, startMs: number, endMs: number }[]} heard recognised words, in time order
 * @returns {{ text: string, startMs: number, endMs: number, source: "match" | "substitute" | "interpolated" }[]}
 */
function alignWords(script, heard) {
  const a = script.map(norm);
  const b = heard.map((h) => norm(h.text));
  const n = a.length;
  const m = b.length;
  // Edit distance table; equal words cost 0, a substitution 1, a missing or an extra word 1.
  const d = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= n; i += 1) {
    for (let j = 1; j <= m; j += 1) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  /** @type {(number | null)[]} */
  const pair = new Array(n).fill(null);
  for (let i = n, j = m; i > 0 && j > 0;) {
    const same = a[i - 1] === b[j - 1];
    if (d[i][j] === d[i - 1][j - 1] + (same ? 0 : 1)) { pair[i - 1] = j - 1; i -= 1; j -= 1; } else if (d[i][j] === d[i - 1][j] + 1) i -= 1; else j -= 1;
  }
  const out = script.map((text, i) => {
    const j = pair[i];
    if (j === null) return { text, startMs: NaN, endMs: NaN, source: /** @type {const} */ ("interpolated") };
    return { text, startMs: heard[j].startMs, endMs: heard[j].endMs, source: a[i] === b[j] ? /** @type {const} */ ("match") : /** @type {const} */ ("substitute") };
  });
  fillGaps(out, heard.length ? heard[heard.length - 1].endMs : 0);
  return out;
}

/** Interpolates the words that matched nothing, evenly between their neighbours; keeps starts non-decreasing. @param {any[]} out @param {number} endOfSpeech */
function fillGaps(out, endOfSpeech) {
  let i = 0;
  while (i < out.length) {
    if (!Number.isNaN(out[i].startMs)) { i += 1; continue; }
    let j = i;
    while (j < out.length && Number.isNaN(out[j].startMs)) j += 1;
    const from = i === 0 ? 0 : out[i - 1].endMs;
    const to = j === out.length ? Math.max(endOfSpeech, from) : out[j].startMs;
    const step = (to - from) / (j - i);
    for (let k = i; k < j; k += 1) { out[k].startMs = Math.round(from + step * (k - i)); out[k].endMs = Math.round(from + step * (k - i + 1)); }
    i = j;
  }
  for (let k = 1; k < out.length; k += 1) if (out[k].startMs < out[k - 1].startMs) out[k].startMs = out[k - 1].startMs;
}

module.exports = { alignWords, scriptWords, norm };
