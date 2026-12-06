// @ts-check
"use strict";
// Static site to native import, step 3: the sandbox only allows `data:` images and fonts, so every `url(...)` that
// points into the site folder is replaced by a data URI. External URLs and anything missing are left alone.
const fs = require("fs");
const { resolveInside, mimeFor } = require("./site-native-static-server");
const path = require("path");

const MAX_FILE = 2 * 1024 * 1024;
const URL_RE = /url\(\s*(["']?)([^"')]+)\1\s*\)/g;

/**
 * @param {string} css css text or an inline style @param {string} baseUrl absolute URL that relative references resolve against
 * @param {{ origin: string, root: string }} site @param {string[]} warnings collects what could not be inlined
 */
function inlineLocalUrls(css, baseUrl, site, warnings) {
  return css.replace(URL_RE, (whole, quote, ref) => {
    if (/^(data:|#|about:)/.test(ref)) return whole;
    let abs;
    try { abs = new URL(ref, baseUrl); } catch { return whole; }
    if (abs.origin !== site.origin) return whole;
    const file = resolveInside(site.root, abs.pathname);
    if (!file) { warnings.push(`File not found for url(${ref}).`); return whole; }
    const size = fs.statSync(file).size;
    if (size > MAX_FILE) { warnings.push(`${path.basename(file)} is larger than 2 MB and was not embedded.`); return whole; }
    return `url("data:${mimeFor(path.extname(file)).split(";")[0]};base64,${fs.readFileSync(file).toString("base64")}")`;
  });
}

/**
 * The site's own stylesheets, in document order, with their references already inlined.
 * @param {string[]} hrefs absolute URLs of `link[rel=stylesheet]` @param {{ origin: string, root: string }} site @param {string[]} warnings
 */
function readStylesheets(hrefs, site, warnings) {
  const out = [];
  for (const href of hrefs) {
    let abs;
    try { abs = new URL(href); } catch { continue; }
    if (abs.origin !== site.origin) continue; // fonts.googleapis.com stays a link (headLinks)
    const file = resolveInside(site.root, abs.pathname);
    if (!file) { warnings.push(`Stylesheet ${abs.pathname} not found.`); continue; }
    out.push(inlineLocalUrls(fs.readFileSync(file, "utf8"), abs.href, site, warnings));
  }
  return out;
}

module.exports = { inlineLocalUrls, readStylesheets };
