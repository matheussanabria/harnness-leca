// @ts-check
// Normalization used by the location engine (EP-38.06): comparable names, phones and websites. Pure functions.
const STOP = new Set(["de", "da", "do", "das", "dos", "e", "the", "ltda", "me", "epp", "eireli"]);

/** Lowercase, no accents, no punctuation, no filler words. @param {string | null | undefined} s */
function normalizeName(s) {
  if (!s) return "";
  return String(s)
    .normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter((w) => w && !STOP.has(w)).join(" ");
}

/** Digits only, without the Brazil country code; null when it cannot be a phone. @param {string | null | undefined} s */
function normalizePhone(s) {
  if (!s) return null;
  let d = String(s).replace(/\D+/g, "");
  if (d.startsWith("55") && d.length >= 12) d = d.slice(2);
  return d.length >= 8 && d.length <= 11 ? d : null;
}

/** Host of a website without www; null when not parseable. @param {string | null | undefined} s */
function websiteHost(s) {
  if (!s) return null;
  try {
    return new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`).hostname.replace(/^www\./, "").toLowerCase() || null;
  } catch {
    return null;
  }
}

/** Dice coefficient over character bigrams, 0 to 1. @param {string} a @param {string} b */
function similarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const grams = (/** @type {string} */ s) => {
    const m = new Map();
    for (let i = 0; i < s.length - 1; i++) m.set(s.slice(i, i + 2), (m.get(s.slice(i, i + 2)) || 0) + 1);
    return m;
  };
  const ga = grams(a);
  const gb = grams(b);
  let hit = 0;
  for (const [g, n] of ga) hit += Math.min(n, gb.get(g) || 0);
  const total = Math.max(0, a.length - 1) + Math.max(0, b.length - 1);
  return total ? (2 * hit) / total : 0;
}

module.exports = { normalizeName, normalizePhone, websiteHost, similarity };
