// @ts-check
"use strict";
// Static site to native import, step 1: serves the site folder on 127.0.0.1 so a real browser can run it.
// Only files inside the folder are served; the port is random and the server lives for one conversion.
const fs = require("fs");
const http = require("http");
const path = require("path");

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif",
  ".ico": "image/x-icon", ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf",
};

/** @param {string} ext */
function mimeFor(ext) { return /** @type {Record<string,string>} */ (MIME)[ext.toLowerCase()] || "application/octet-stream"; }

/**
 * Maps a request path to a file inside `root`, or null when it would leave the folder.
 * @param {string} root absolute folder @param {string} urlPath
 */
function resolveInside(root, urlPath) {
  let rel;
  try { rel = decodeURIComponent(urlPath.split("?")[0].split("#")[0]); } catch { return null; }
  const file = path.resolve(root, `.${rel === "/" ? "/index.html" : rel}`);
  if (file !== root && !file.startsWith(root + path.sep)) return null;
  try { return fs.statSync(file).isFile() ? file : null; } catch { return null; }
}

/** @param {string} dir @returns {Promise<{ origin: string, root: string, close: () => Promise<void> }>} */
function serveSite(dir) {
  const root = path.resolve(dir);
  const server = http.createServer((req, res) => {
    const file = resolveInside(root, req.url || "/");
    if (!file) { res.statusCode = 404; return res.end(); }
    res.setHeader("content-type", mimeFor(path.extname(file)));
    res.end(fs.readFileSync(file));
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = /** @type {import("net").AddressInfo} */ (server.address());
      resolve({ origin: `http://127.0.0.1:${addr.port}`, root, close: () => new Promise((r) => { server.close(() => r(undefined)); server.closeAllConnections?.(); }) });
    });
  });
}

module.exports = { serveSite, resolveInside, mimeFor };
