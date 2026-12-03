// @ts-check
"use strict";
/**
 * Pure and deterministic: writes a narration the way it is spoken, in Brazilian Portuguese (EP-30.16, ADR-024).
 * Numbers, percentages, currency, times, ordinals, units and common abbreviations become words; punctuation is kept
 * for the prosody (one mark per pause, a final stop). The result is what is hashed and approved, so the person sees
 * what will be said. Word positions move when a number becomes several words: `map` says where each source word went,
 * so the `span` of the screen texts can follow (remapSpan). Pronunciation tweaks that keep one word per word
 * (pronounceForSpeech) apply only at speech time: the caption keeps the written spelling ("Harness").
 */
const { cardinal, ordinal } = require("./video-pt-numbers.service");

const ABBREV = new Map([
  ["dr", "doutor"], ["dra", "doutora"], ["sr", "senhor"], ["sra", "senhora"], ["p/", "para"], ["c/", "com"], ["pq", "porque"],
  ["vc", "você"], ["vcs", "vocês"], ["tb", "também"], ["tbm", "também"], ["hj", "hoje"], ["etc", "etcétera"], ["obs", "observação"],
  ["nº", "número"], ["n°", "número"], ["ex", "por exemplo"],
]);
const DROP_DOT = new Set(["dr", "dra", "sr", "sra", "ex", "obs", "nº", "n°"]);
const ACRONYMS = new Map([["IA", "i á"], ["TI", "tê i"], ["UX", "u xis"], ["UI", "u i"], ["PO", "pê ó"], ["CTA", "cê tê á"]]);
/** @type {Map<string, [string, string]>} */
const UNIT_WORDS = new Map([["s", ["segundo", "segundos"]], ["seg", ["segundo", "segundos"]], ["ms", ["milissegundo", "milissegundos"]], ["min", ["minuto", "minutos"]], ["h", ["hora", "horas"]], ["kg", ["quilo", "quilos"]], ["km", ["quilômetro", "quilômetros"]]]);
/** One word for one word, spoken only. Tuned by ear on the local voice; the written text is never changed. */
const PRONUNCIATION = new Map([["harness", "Rárnes"]]);
const NOT_FEM = new Set(["mais", "menos", "pais", "gás"]);

const NUM = "\\d{1,3}(?:\\.\\d{3})+(?:,\\d+)?|\\d+(?:,\\d+)?";
const NUM_RE = new RegExp(`^(?:${NUM})$`);
const CUR_RE = new RegExp(`^R\\$(${NUM})$`);
const PCT_RE = new RegExp(`^(${NUM})%$`);
const UNIT_RE = new RegExp(`^(${NUM})(s|seg|ms|min|h|kg|km)$`);
const TIME_RE = /^(\d{1,2})(?:h|:)(\d{2})?$/;
const ORD_RE = /^(\d{1,3})([ºª°])$/;

/** @param {string} raw @returns {number} */
const intOf = (raw) => Number(raw.split(",")[0].replace(/\./g, ""));
/** @param {number} n @param {[string, string]} forms */
const plural = (n, forms) => (n === 1 ? forms[0] : forms[1]);
/** @param {string} raw @returns {boolean} true for exactly one ("1", not "1,5") */
const isOne = (raw) => !raw.includes(",") && intOf(raw) === 1;
/** @param {string} word @returns {boolean} true when a plural feminine word follows a number */
function isFem(word) {
  const w = word.toLowerCase().replace(/[^\p{L}]/gu, "");
  return /as$/.test(w) && !NOT_FEM.has(w);
}

/** @param {string} raw a number as written in pt-BR ("1.500,5") @param {boolean} fem @returns {string} */
function numberWords(raw, fem) {
  const [intRaw, fracRaw] = raw.split(",");
  const digits = intRaw.replace(/\./g, "");
  const spell = (/** @type {string} */ d) => d.split("").map((x) => cardinal(Number(x))).join(" ");
  const int = digits.length > 9 ? spell(digits) : cardinal(Number(digits), fem && !fracRaw);
  if (!fracRaw) return int;
  const zeros = (fracRaw.match(/^0*/) || [""])[0].length;
  const rest = fracRaw.slice(zeros);
  const frac = [...Array(zeros).fill("zero"), ...(rest ? [rest.length > 2 ? spell(rest) : cardinal(Number(rest))] : [])].join(" ");
  return `${int} vírgula ${frac}`;
}

/** @param {string} raw @param {string} scale the next word: "mil", "milhão" or "milhões" count as part of the amount @returns {{ words: string, used: number }} */
function currency(raw, scale) {
  if (/^(mil|milhão|milhões)$/i.test(scale)) return { words: `${numberWords(raw, false)} ${scale.toLowerCase()}${/^milh/i.test(scale) ? " de" : ""} reais`, used: 2 };
  const cents = raw.split(",")[1];
  const reais = intOf(raw);
  const c = cents ? Number(cents.padEnd(2, "0").slice(0, 2)) : 0;
  const de = reais >= 1000000 && reais % 1000000 === 0 ? " de" : "";
  const main = `${cardinal(reais)}${de} ${plural(reais, ["real", "reais"])}`;
  return { words: c ? `${main} e ${cardinal(c)} ${plural(c, ["centavo", "centavos"])}` : main, used: 1 };
}

/** @param {string} word @param {string} like @returns {string} word capitalized when `like` is */
const capitalizeLike = (word, like) => (/^\p{Lu}/u.test(like) ? word[0].toUpperCase() + word.slice(1) : word);

/** @param {string} token @returns {{ core: string, trail: string }} the token without surrounding marks, and its final punctuation */
function splitToken(token) {
  const m = token.match(/^[("'“‘[¿¡]*(.*?)[)"'”’\]]*([.,;:!?…]*)$/su);
  return { core: m ? m[1] : token, trail: m ? m[2] : "" };
}

/** @param {string} trail punctuation run @returns {string} one mark: ? beats !, an ellipsis is a stop */
function trailMark(trail) {
  if (!trail) return "";
  if (trail.includes("?")) return "?";
  if (trail.includes("!")) return "!";
  if (trail.includes("…") || trail.includes(".")) return ".";
  return trail[0];
}

/**
 * @param {string} core a token without surrounding marks @param {string[]} after the cores of the next two tokens
 * @returns {{ words: string, used: number } | null} the spoken words and how many source tokens were consumed
 */
function expandCore(core, after) {
  const lower = core.toLowerCase();
  const [n1 = "", n2 = ""] = after;
  if (ACRONYMS.has(core)) return { words: String(ACRONYMS.get(core)), used: 1 };
  if (ABBREV.has(lower)) return { words: capitalizeLike(String(ABBREV.get(lower)), core), used: 1 };
  if (core === "R$" && NUM_RE.test(n1)) {
    const hit = currency(n1, n2);
    return { words: hit.words, used: hit.used + 1 };
  }
  let m = core.match(CUR_RE);
  if (m) return currency(m[1], n1);
  if ((m = core.match(PCT_RE))) return { words: `${numberWords(m[1], false)} por cento`, used: 1 };
  if (NUM_RE.test(core) && n1 === "%") return { words: `${numberWords(core, false)} por cento`, used: 2 };
  if ((m = core.match(ORD_RE))) return { words: ordinal(Number(m[1]), m[2] === "ª"), used: 1 };
  if ((m = core.match(TIME_RE)) && Number(m[1]) < 24) {
    const h = Number(m[1]);
    if (!m[2] || m[2] === "00") return { words: `${cardinal(h, true)} ${plural(h, ["hora", "horas"])}`, used: 1 };
    return { words: `${cardinal(h, true)} e ${cardinal(Number(m[2]))}`, used: 1 };
  }
  if ((m = core.match(UNIT_RE))) return { words: `${numberWords(m[1], false)} ${plural(isOne(m[1]) ? 1 : 2, /** @type {[string, string]} */ (UNIT_WORDS.get(m[2])))}`, used: 1 };
  if (NUM_RE.test(core)) {
    const unit = UNIT_WORDS.get(n1.toLowerCase());
    if (unit) return { words: `${numberWords(core, false)} ${plural(isOne(core) ? 1 : 2, unit)}`, used: 2 };
    return { words: numberWords(core, !core.includes(",") && isFem(n1)), used: 1 };
  }
  return null;
}

/**
 * @param {string} text the narration as written
 * @returns {{ text: string, changed: boolean, map: { start: number, count: number }[] }}
 * `map[k]` is where source word k went: its first word index in the result and how many words it became.
 */
function normalizeNarration(text) {
  const src = String(text ?? "").trim().split(/\s+/).filter(Boolean);
  const parts = src.map(splitToken);
  /** @type {string[]} */ const out = [];
  /** @type {{ start: number, count: number }[]} */ const map = [];
  for (let k = 0; k < src.length; k += 1) {
    const { core, trail } = parts[k];
    if (!/[\p{L}\p{N}]/u.test(core)) { // a lone dash or mark: no word of its own, a pause on the word before
      map.push({ start: out.length, count: 0 });
      if (out.length && /^[-–—]+$/.test(core)) out[out.length - 1] = `${out[out.length - 1].replace(/[.,;:!?]*$/, "")},`;
      continue;
    }
    const hit = expandCore(core, [parts[k + 1]?.core ?? "", parts[k + 2]?.core ?? ""]);
    const used = hit ? hit.used : 1;
    const lastTrail = parts[k + used - 1].trail || (used > 1 ? trail : "");
    const mark = DROP_DOT.has(core.toLowerCase()) && lastTrail === "." ? "" : trailMark(lastTrail);
    const words = (hit ? hit.words : core).split(" ");
    const start = out.length;
    words.forEach((w, i) => out.push(i === words.length - 1 ? `${w}${mark}` : w));
    map.push({ start, count: words.length });
    for (let u = 1; u < used; u += 1) map.push({ start, count: 0 });
    k += used - 1;
  }
  if (out.length && !/[.!?]$/.test(out[out.length - 1])) out[out.length - 1] = `${out[out.length - 1].replace(/[,;:]$/, "")}.`;
  const result = out.join(" ");
  return { text: result, changed: result !== src.join(" "), map };
}

/**
 * @param {{ start: number, count: number }[]} map from normalizeNarration @param {[number, number]} span in source words
 * @returns {[number, number]} the same words in the normalized text
 */
function remapSpan(map, span) {
  const first = map[span[0]];
  const last = map[span[1]];
  if (!first || !last) return span;
  return [first.start, Math.max(first.start, last.start + Math.max(last.count, 1) - 1)];
}

/** One word for one word, applied only to what the voice reads. @param {string} text @returns {string} */
function pronounceForSpeech(text) {
  return text.split(" ").map((w) => {
    const m = w.match(/^(.*?)([.,;:!?]*)$/su);
    const hit = PRONUNCIATION.get((m ? m[1] : w).toLowerCase());
    return hit ? `${hit}${m ? m[2] : ""}` : w;
  }).join(" ");
}

/**
 * The spoken form of a written narration: numbers and symbols written out, pronunciation applied. Pure and deterministic,
 * so it is derived from the narration instead of being approved (EP-30.16 polish).
 * @param {string} narration the narration as written @returns {{ spoken: string, map: { start: number, count: number }[] }}
 * `map[k]` is where written word k went in the spoken words (first index and how many words it became).
 */
function spokenForm(narration) {
  const norm = normalizeNarration(narration);
  return { spoken: pronounceForSpeech(norm.text), map: norm.map };
}

module.exports = { normalizeNarration, remapSpan, pronounceForSpeech, spokenForm };
