// @ts-check
"use strict";
/**
 * Pure: SSML for the local Windows voice (EP-30.16). System.Speech `SpeakSsml` honours `<s>` and `<break>` on the
 * "Microsoft Maria Desktop" voice (checked: a 250 ms break lengthens the wave by about 230 ms), so the narration gets a
 * short pause between sentences. Words are untouched, so the alignment by order still holds.
 */

const NS = "http://www.w3.org/2001/10/synthesis";
const DEFAULT_BREAK_MS = 250;

/** @param {string} s @returns {string} */
const escapeXml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** @param {string} text @returns {string[]} sentences, split after . ! or ? followed by a space */
const sentencesOf = (text) => text.trim().split(/(?<=[.!?])\s+/).filter(Boolean);

/**
 * @param {string} text plain narration @param {{ breakMs?: number, lang?: string }} [opts]
 * @returns {string} an SSML document: one <s> per sentence, a <break> between sentences
 */
function buildSsml(text, opts = {}) {
  const breakMs = Number.isInteger(opts.breakMs) && /** @type {number} */ (opts.breakMs) >= 0 ? opts.breakMs : DEFAULT_BREAK_MS;
  const body = sentencesOf(text).map((s) => `<s>${escapeXml(s)}</s>`).join(`<break time="${breakMs}ms"/>`);
  return `<speak version="1.0" xmlns="${NS}" xml:lang="${opts.lang || "pt-BR"}">${body}</speak>`;
}

module.exports = { buildSsml, escapeXml, sentencesOf, DEFAULT_BREAK_MS };
