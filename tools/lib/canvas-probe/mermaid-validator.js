// @ts-check
"use strict";
// The app's own diagram validation (ui/web/src/features/diagram/validate.ts) in headless Chrome. mermaid.parse needs a
// DOM: in plain Node it fails for flowchart, state, class and gantt ("DOMPurify.addHook is not a function"), so a Node
// validator would call valid answers invalid. The .ts sources are served with their types stripped by Node itself.
const fs = require("node:fs");
const path = require("node:path");
const { stripTypeScriptTypes } = require("node:module");

const ROOT = path.join(__dirname, "..", "..", "..");
const WEB_SRC = path.join(ROOT, "ui", "web", "src");
const ORIGIN = "http://localhost:59996";

// Some packages do not export ./package.json, so the folder is found from the package's own main file.
function packageDist(/** @type {string} */ pkg) {
  const main = require.resolve(pkg);
  const marker = `${path.sep}${pkg}${path.sep}`;
  return path.join(main.slice(0, main.lastIndexOf(marker) + marker.length), "dist");
}

const HTML = `<!doctype html><meta charset="utf-8"><title>validator</title>
<script type="importmap">{"imports":{"mermaid":"/mm/mermaid.esm.min.mjs","dompurify":"/dp/purify.es.mjs"}}</script>
<script type="module">
  import { validateDiagram } from "/src/features/diagram/validate.ts";
  window.validateDiagram = validateDiagram;
  window.__ready = true;
</script>`;

/**
 * @param {{ launch?: () => Promise<{ browser: any }> }} [options] `launch` is injectable for tests
 * @returns {Promise<{ validate: (source: string) => Promise<{ ok: boolean, type?: string, line?: number, message?: string }>, close: () => Promise<void> }>}
 */
async function createMermaidValidator(options = {}) {
  const launch = options.launch || (() => require("../../atelier-pilot/lib/browser").launchBrowser());
  const { browser } = await launch();
  // The caller only gets `close` when the setup succeeds, so a failed setup (a slow machine past the timeout, a bad
  // page) must close the browser here: an open one keeps the process alive forever and hangs the test run.
  try {
    const page = await openValidatorPage(browser);
    return {
      validate: (source) => page.evaluate((text) => /** @type {any} */ (window).validateDiagram(text), source),
      close: () => browser.close(),
    };
  } catch (error) {
    await browser.close().catch(() => {});
    throw error;
  }
}

/** The page that runs the app's validator, with the sources served from disk. @param {any} browser */
async function openValidatorPage(browser) {
  const roots = { "/src/": WEB_SRC, "/mm/": packageDist("mermaid"), "/dp/": packageDist("dompurify") };
  const page = await browser.newPage();
  await page.route(`${ORIGIN}/**`, async (/** @type {any} */ route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/") return route.fulfill({ contentType: "text/html", body: HTML });
    const prefix = Object.keys(roots).find((key) => url.pathname.startsWith(key));
    if (!prefix) return route.fulfill({ status: 404, body: "" });
    const root = /** @type {Record<string, string>} */ (roots)[prefix];
    const file = path.join(root, url.pathname.slice(prefix.length));
    if (!file.startsWith(root) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: "" });
    const code = fs.readFileSync(file, "utf8");
    return route.fulfill({ contentType: "text/javascript", body: file.endsWith(".ts") ? stripTypeScriptTypes(code) : code });
  });
  await page.goto(`${ORIGIN}/`);
  await page.waitForFunction(() => /** @type {any} */ (window).__ready === true, null, { timeout: 30000 });
  return page;
}

module.exports = { createMermaidValidator };