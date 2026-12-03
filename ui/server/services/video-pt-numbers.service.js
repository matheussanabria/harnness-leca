// @ts-check
"use strict";
/**
 * Pure: Brazilian Portuguese cardinal and ordinal numbers written out, for the spoken narration (EP-30.16).
 * Cardinals go up to 999 999 999. The units 1 and 2 and the hundreds agree in gender ("duas mil pessoas").
 */

const UNITS = ["zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const UNITS_F = { 1: "uma", 2: "duas" };
const TENS = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const HUNDREDS = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];
const ORD_UNITS = ["", "primeiro", "segundo", "terceiro", "quarto", "quinto", "sexto", "sétimo", "oitavo", "nono"];
const ORD_TENS = ["", "décimo", "vigésimo", "trigésimo", "quadragésimo", "quinquagésimo", "sexagésimo", "septuagésimo", "octogésimo", "nonagésimo"];
const ORD_HUNDREDS = ["", "centésimo"];

/** @param {number} n 1..999 @param {boolean} fem @returns {string} */
function below1000(n, fem) {
  if (n === 100) return "cem";
  const h = Math.floor(n / 100);
  const rest = n % 100;
  const parts = [];
  if (h) parts.push(fem && h >= 2 ? HUNDREDS[h].replace(/os$/, "as") : HUNDREDS[h]);
  if (rest) {
    if (rest < 20) parts.push(fem && rest <= 2 ? UNITS_F[/** @type {1 | 2} */ (rest)] : UNITS[rest]);
    else {
      const u = rest % 10;
      parts.push(u ? `${TENS[Math.floor(rest / 10)]} e ${fem && u <= 2 ? UNITS_F[/** @type {1 | 2} */ (u)] : UNITS[u]}` : TENS[Math.floor(rest / 10)]);
    }
  }
  return parts.join(" e ");
}

/**
 * @param {number} n integer 0..999999999
 * @param {boolean} [fem] feminine agreement
 * @returns {string}
 */
function cardinal(n, fem = false) {
  if (!Number.isInteger(n) || n < 0 || n > 999999999) throw new RangeError("cardinal supports 0 to 999999999");
  if (n === 0) return "zero";
  const millions = Math.floor(n / 1000000);
  const thousands = Math.floor((n % 1000000) / 1000);
  const rest = n % 1000;
  const parts = [];
  if (millions) parts.push(millions === 1 ? "um milhão" : `${below1000(millions, false)} milhões`);
  if (thousands) parts.push(thousands === 1 ? "mil" : `${below1000(thousands, fem)} mil`);
  if (rest) parts.push(below1000(rest, fem));
  // "e" joins the last part when it is below 100 or a round hundred ("mil e quinhentos", "mil e cem"); otherwise a space.
  if (parts.length < 2) return parts[0];
  const last = rest || (thousands ? thousands * 1000 : 0);
  const joinE = rest ? rest < 100 || rest % 100 === 0 : (thousands < 100 || thousands % 100 === 0) && millions > 0 && last > 0;
  const head = parts.slice(0, -1).join(" ");
  return joinE ? `${head} e ${parts[parts.length - 1]}` : `${head} ${parts[parts.length - 1]}`;
}

/**
 * @param {number} n integer 1..999
 * @param {boolean} [fem] "primeira" instead of "primeiro"
 * @returns {string}
 */
function ordinal(n, fem = false) {
  if (!Number.isInteger(n) || n < 1 || n > 999) throw new RangeError("ordinal supports 1 to 999");
  const parts = [];
  if (n >= 100) parts.push(ORD_HUNDREDS[Math.floor(n / 100)] || cardinal(Math.floor(n / 100) * 100).replace(/s$/, "") + "ésimo");
  if (n % 100 >= 10) parts.push(ORD_TENS[Math.floor((n % 100) / 10)]);
  if (n % 10) parts.push(ORD_UNITS[n % 10]);
  const text = parts.join(" ");
  return fem ? text.replace(/o\b/g, "a") : text;
}

module.exports = { cardinal, ordinal };
