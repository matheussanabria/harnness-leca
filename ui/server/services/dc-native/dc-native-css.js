// @ts-check
"use strict";
// DC to native import, CSS side: bake helmet attribute-selector rules into element rules, and move big data URIs
// out of the HTML into proto.css custom properties.

const EMBED_LIMIT = 16 * 1024; // data URIs up to this many characters stay inline
const UNSET_FOLD = 20; // this many `unset` longhands in one rule means the source had `all: unset`
const DATA_URI = /data:[a-z0-9.+/-]+;base64,[A-Za-z0-9+/=]+/gi;

/** @param {string} css @returns {Array<{ needles: string[], decls: string }>} */
function attrSelectorRules(css) {
  const rules = [];
  const re = /((?:\[style\*=(?:"[^"]*"|'[^']*')\]\s*,?\s*)+)\{([^}]*)\}/g;
  let m;
  while ((m = re.exec(css))) {
    const needles = [...m[1].matchAll(/\[style\*=(?:"([^"]*)"|'([^']*)')\]/g)].map((x) => x[1] ?? x[2]);
    rules.push({ needles, decls: m[2].trim() });
  }
  return rules;
}

/** @param {string} s */
const squash = (s) => s.replace(/\s+/g, "").toLowerCase();

/**
 * Declarations of the helmet rules that match an inline style text (the runtime serializes `prop: value;`).
 * @param {string} styleText
 * @param {Array<{ needles: string[], decls: string }>} rules
 * @returns {string[]} declarations without !important, later ones win
 */
function bakedDeclarations(styleText, rules) {
  const flat = squash(styleText);
  const out = [];
  for (const rule of rules) {
    if (!rule.needles.some((n) => flat.includes(squash(n)))) continue;
    for (const d of splitDecls(rule.decls)) {
      const decl = d.replace(/!important/gi, "").trim();
      if (decl) out.push(decl);
    }
  }
  return out;
}

/** Splits declarations on `;` outside parentheses and quotes (data URIs contain `;base64,`). @param {string} text */
function splitDecls(text) {
  const out = [];
  let depth = 0, quote = "", cur = "";
  for (const ch of String(text)) {
    if (quote) { if (ch === quote) quote = ""; }
    else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(") depth += 1;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if (ch === ";" && depth === 0) { out.push(cur); cur = ""; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out;
}

/** Inline style text plus baked helmet declarations, as one rule body (last declaration of a property wins). */
function ruleBody(styleText, rules) {
  const byProp = new Map();
  const all = [...splitDecls(styleText), ...bakedDeclarations(styleText, rules)];
  for (const d of all) {
    const i = d.indexOf(":");
    if (i < 1) continue;
    byProp.set(d.slice(0, i).trim().toLowerCase(), d.slice(i + 1).trim());
  }
  // The browser serializes `all: unset` as dozens of `prop: unset` longhands: fold them back.
  const unset = [...byProp].filter(([, v]) => v === "unset");
  if (unset.length >= UNSET_FOLD) unset.forEach(([k]) => byProp.delete(k));
  const decls = [...byProp].map(([k, v]) => `${k}: ${v};`);
  return (unset.length >= UNSET_FOLD ? ["all: unset;", ...decls] : decls).join(" ");
}

/**
 * Replace each data URI longer than the limit by var(--asset-n); the same URI reuses the same variable.
 * @param {string} text html or css
 * @param {Map<string, string>} assets uri -> variable name, shared across screens
 * @param {{ bare?: boolean }} [opts] bare: inside an attribute, wrap as url(var()) is not possible, so only CSS text is replaced
 */
function extractBigUris(text, assets) {
  return text.replace(DATA_URI, (uri) => {
    if (uri.length <= EMBED_LIMIT) return uri;
    if (!assets.has(uri)) assets.set(uri, `--asset-${assets.size + 1}`);
    return `__ASSET_VAR__${assets.get(uri)}__`;
  });
}

/** Final text: markers become var(--asset-n) (inside `url(...)` the whole url() is replaced). */
function resolveAssetMarkers(text) {
  return text
    .replace(/url\(\s*["']?__ASSET_VAR__(--asset-\d+)__["']?\s*\)/g, "var($1)")
    .replace(/__ASSET_VAR__(--asset-\d+)__/g, "var($1)");
}

/** @param {Map<string, string>} assets */
function assetRoot(assets) {
  if (!assets.size) return "";
  const lines = [...assets].map(([uri, name]) => `  ${name}: url("${uri}");`);
  return `:root {\n${lines.join("\n")}\n}\n`;
}

module.exports = { splitDecls, EMBED_LIMIT, attrSelectorRules, bakedDeclarations, ruleBody, extractBigUris, resolveAssetMarkers, assetRoot };
