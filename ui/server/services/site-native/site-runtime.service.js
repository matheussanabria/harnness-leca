// @ts-check
"use strict";
// Site run mode: the Atelier keeps the uploaded site next to the native prototype (`<proto>/site/`) and can run it
// live in the sandbox. This module copies the site, builds the document the iframe loads, and resolves asset requests.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { resolveInside, mimeFor } = require("./site-native-static-server");
const { SHIM_SOURCE } = require("./site-runtime-shim");

const SAFE_PROTO = /^[a-z0-9][a-z0-9-]{0,63}$/;

/** Copies the site folder into the prototype and marks it in proto.json. @param {string} siteDir @param {string} protoDir */
function keepSite(siteDir, protoDir) {
  const target = path.join(protoDir, "site");
  fs.rmSync(target, { recursive: true, force: true });
  fs.cpSync(siteDir, target, { recursive: true });
  const file = path.join(protoDir, "proto.json");
  const proto = JSON.parse(fs.readFileSync(file, "utf8"));
  proto.metadata = { ...(proto.metadata || {}), site: { entry: "index.html" } };
  fs.writeFileSync(file, `${JSON.stringify(proto, null, 2)}\n`, "utf8");
}

/** @param {string} projectDir @param {string} protoId @returns {string | null} absolute site root, or null */
function siteRoot(projectDir, protoId) {
  if (!SAFE_PROTO.test(protoId)) return null;
  const root = path.resolve(projectDir, "design", "prototypes", protoId, "site");
  return fs.existsSync(path.join(root, "index.html")) ? root : null;
}

/**
 * The entry document: the shim goes first in <head>, and every inline script gets the nonce. Relative URLs in the site
 * keep working because the document is served from the same folder as its assets.
 * @param {string} html @param {string} nonce
 */
function buildRunDocument(html, nonce) {
  const withNonce = html.replace(/<script\b(?![^>]*\bnonce\s*=)([^>]*)>/gi, `<script nonce="${nonce}"$1>`);
  const shim = `<script nonce="${nonce}">${SHIM_SOURCE}</script>`;
  if (/<head[^>]*>/i.test(withNonce)) return withNonce.replace(/<head[^>]*>/i, (m) => `${m}${shim}`);
  return `${shim}${withNonce}`;
}

/** @param {string} nonce */
function runHeaders(nonce) {
  const csp = [
    "default-src 'none'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob:",
    "media-src 'self' data: blob:",
    `script-src 'self' 'nonce-${nonce}'`,
    "connect-src 'self'",
    "frame-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join("; ");
  return { "Content-Security-Policy": csp, "X-Content-Type-Options": "nosniff", "X-Frame-Options": "SAMEORIGIN" };
}

/**
 * @param {string} projectDir @param {string} protoId @param {string} rel path inside the site ("" is the entry)
 * @returns {{ status: number, headers: Record<string, string>, body: Buffer | string }}
 */
function serveSiteFile(projectDir, protoId, rel) {
  const root = siteRoot(projectDir, protoId);
  if (!root) return { status: 404, headers: { "Content-Type": "text/plain" }, body: "Site not found" };
  const file = resolveInside(root, `/${rel || "index.html"}`);
  if (!file) return { status: 404, headers: { "Content-Type": "text/plain" }, body: "Not found" };
  // The sandbox has an opaque origin: module scripts and fonts are fetched with CORS, so every response allows it.
  const cors = { "Access-Control-Allow-Origin": "*", "Cross-Origin-Resource-Policy": "cross-origin", "Cache-Control": "no-store" };
  const isEntry = path.relative(root, file) === "index.html";
  if (isEntry) {
    const nonce = crypto.randomBytes(16).toString("hex");
    return { status: 200, headers: { ...cors, ...runHeaders(nonce), "Content-Type": "text/html; charset=utf-8" }, body: buildRunDocument(fs.readFileSync(file, "utf8"), nonce) };
  }
  return { status: 200, headers: { ...cors, "Content-Type": mimeFor(path.extname(file)), "X-Content-Type-Options": "nosniff" }, body: fs.readFileSync(file) };
}

module.exports = { keepSite, siteRoot, buildRunDocument, runHeaders, serveSiteFile };
