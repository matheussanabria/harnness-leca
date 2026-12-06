// @ts-check
"use strict";
// DC to native import, step 3: renders every DC screen in a real browser and runs the in-page extractor.
// No network: the DC runtime is served from ui/public, fonts and anything else are refused.
const fs = require("fs");
const path = require("path");
const { markNavHandlers } = require("./dc-native-template-prep");
const { extractScreenInPage } = require("./dc-native-page-extract");

const ORIGIN = "http://dc.local/";

/** Closing Playwright can hang on Windows: wait 3 s, then end the process. */
async function closeQuickly(browser) {
  const closing = browser.close().catch(() => {});
  await Promise.race([closing, new Promise((r) => setTimeout(r, 3000))]);
  try { browser.process()?.kill(); } catch { /* already gone */ }
}

/**
 * @param {{ projectDir: string, repoRoot: string, protoId: string, screenIds: string[], dropSelectors?: string[], viewport?: { width: number, height: number } }} input
 * @param {{ render?: Function, launchBrowser?: Function }} [deps]
 * @returns {Promise<{ screens: Array<{ id: string, html: string, rules: any[], warnings: string[], interactions: string[], headStyles: string[], headLinks: string[], pidStart: number, pidCount: number, navCount: number, navMarked: number }>, errors: string[] }>}
 */
async function captureScreens(input, deps = {}) {
  const render = deps.render || require("../prototype-sandbox-renderer.service").renderSandboxScreen;
  const launch = deps.launchBrowser || require("../../../../tools/atelier-pilot/lib/browser").launchBrowser;
  const vendorDir = path.join(input.repoRoot, "ui", "public", "js", "vendor", "dc-runtime");
  const { browser } = await launch();
  const screens = [];
  const errors = [];
  let pidStart = 1;
  try {
    for (const id of input.screenIds) {
      const r = render(input.projectDir, input.repoRoot, input.protoId, id);
      if (!r.ok) { errors.push(`${id}: ${r.error}`); continue; }
      const { html, marked } = markNavHandlers(r.html);
      const page = await browser.newPage({ viewport: input.viewport || { width: 1280, height: 900 } });
      try {
        await page.route("**/*", (route) => {
          const url = route.request().url();
          if (url === ORIGIN) return route.fulfill({ body: html, contentType: "text/html; charset=utf-8" });
          const m = url.match(/\/js\/vendor\/dc-runtime\/([A-Za-z0-9._-]+)$/);
          if (m && fs.existsSync(path.join(vendorDir, m[1]))) return route.fulfill({ path: path.join(vendorDir, m[1]), contentType: "text/javascript" });
          return route.abort();
        });
        await page.goto(ORIGIN, { waitUntil: "load" });
        await page.waitForSelector("#dc-root [data-dc-tpl]", { timeout: 20000 });
        await page.waitForTimeout(800); // runtime re-renders after first paint
        const out = await page.evaluate(extractScreenInPage, { screenIds: input.screenIds, pidStart, dropSelectors: input.dropSelectors });
        if (!out.html) { errors.push(`${id}: ${out.warnings.join(" ")}`); continue; }
        screens.push({ id, ...out, pidStart, navMarked: marked });
        pidStart += out.pidCount;
      } catch (err) {
        errors.push(`${id}: ${String(err.message).split("\n")[0]}`);
      } finally {
        await page.close().catch(() => {});
      }
    }
  } finally {
    await closeQuickly(browser);
  }
  return { screens, errors };
}

module.exports = { captureScreens, ORIGIN };
