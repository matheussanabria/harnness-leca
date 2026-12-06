// @ts-check
"use strict";
/**
 * EP-35.04: the hook title of a suggested clip. The rule and the person's own example titles go into the prompt (the
 * examples live in `global/video-title-examples.json`, not in the code); a proper name in the title that the speech
 * never says is flagged for review, never rewritten. The check is advisory: it looks for the first letters of each
 * capitalised word in the chunk text, so a title written in Title Case may be flagged by mistake and costs a glance.
 */
const fs = require("fs");
const path = require("path");
const { ROOT } = require("../../../tools/lib/root");

const MAX_EXAMPLES = 5;
const MAX_EXAMPLE_CHARS = 120;
const STEM = 5;
/** First words that start a title without being a name. */
const OPENERS = new Set(["o", "a", "os", "as", "um", "uma", "como", "por", "porque", "quando", "isso", "esse", "essa", "este", "esta", "que", "se", "e"]);

/** @param {string} s */
const plain = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** @returns {string} where the example titles are kept */
const defaultFile = () => path.join(ROOT, "global", "video-title-examples.json");

/**
 * Example titles chosen by the person; empty when the file is missing or malformed.
 * @param {string} [file] @returns {string[]}
 */
function loadTitleExamples(file = defaultFile()) {
  let data;
  try { data = JSON.parse(fs.readFileSync(file, "utf8")); } catch { return []; }
  const list = Array.isArray(data?.examples) ? data.examples : [];
  return list.filter((t) => typeof t === "string" && t.trim()).map((t) => t.trim().slice(0, MAX_EXAMPLE_CHARS)).slice(0, MAX_EXAMPLES);
}

/** Lines that define the hook title in the prompt. @param {string[]} examples @returns {string[]} */
function titleRuleLines(examples) {
  const lines = [
    "Titulo gancho: especifico, com um nome proprio ou uma promessa clara, em ate 80 caracteres. Todo nome proprio do titulo precisa aparecer na fala dos dados; nao invente nome nem fato.",
  ];
  if (examples.length) lines.push(`Exemplos de titulo que a pessoa aprova: ${examples.map((t) => `"${t}"`).join("; ")}. Copie o estilo, nunca o conteudo.`);
  return lines;
}

/**
 * "revisar" when a capitalised word of the title (an ALL CAPS word is emphasis and is skipped) does not start any word
 * of the speech; "ok" otherwise.
 * @param {string} title @param {string} text the chunk lines the model saw @returns {"ok" | "revisar"}
 */
function checkTitle(title, text) {
  const haystack = plain(text);
  const words = title.split(/[^\p{L}]+/u).filter(Boolean);
  for (const [i, w] of words.entries()) {
    if (w.length < 3 || w !== w[0].toUpperCase() + w.slice(1).toLowerCase()) continue; // not capitalised, or ALL CAPS emphasis
    if (i === 0 && OPENERS.has(plain(w))) continue;
    if (!haystack.includes(plain(w).slice(0, STEM))) return "revisar";
  }
  return "ok";
}

module.exports = { loadTitleExamples, titleRuleLines, checkTitle, MAX_EXAMPLES };
