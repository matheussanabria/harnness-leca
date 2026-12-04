// @ts-check
"use strict";
// EP-15.07: layout sensor run when the agent tries to finish. Renders each screen of the prototype in a real browser
// at desktop and phone widths and refuses completion once when content pokes past the edge, so the model fixes it.
// No browser available means no check: the sensor never blocks on its own failure.
const fs = require("fs");
const path = require("path");
const { renderSandboxScreen } = require("./prototype-sandbox-renderer.service");
const { pageChecks } = require("../../../tools/atelier-pilot/review-checks");

const WIDTHS = [1280, 390];
// Motion timelines start elements at opacity 0; the check must measure the final layout.
const SHOW_ALL = "*{opacity:1 !important;transform:none !important;animation:none !important;transition:none !important}";

/** Closing a Playwright browser can hang for a minute on Windows: wait 3 s, then end the process this sensor spawned. */
async function closeQuickly(browser) {
  const closing = browser.close().catch(() => {});
  await Promise.race([closing, new Promise((resolve) => setTimeout(resolve, 3000))]);
  try { browser.process()?.kill(); } catch { /* already gone */ }
}

/** @param {string} protoDir @param {{ fs: typeof fs, path: typeof path }} deps */
function screenIds(protoDir, deps) {
  try { return deps.fs.readdirSync(deps.path.join(protoDir, "screens")).filter((f) => f.endsWith(".html")).map((f) => f.slice(0, -5)); } catch { return []; }
}

/**
 * Overflow findings per screen and width. Empty array when fine or when no browser is available.
 * @param {{ projectDir: string, protoDir: string, protoId: string }} ctx
 * @returns {Promise<Array<{ screen: string, width: number, offenders: string[] }>>}
 */
async function checkLayout({ projectDir, protoDir, protoId }, deps = { fs, path }) {
  let browser;
  try {
    const { launchBrowser } = require("../../../tools/atelier-pilot/lib/browser");
    browser = (await launchBrowser()).browser;
  } catch {
    return [];
  }
  const findings = [];
  try {
    for (const screen of screenIds(protoDir, deps)) {
      const r = renderSandboxScreen(projectDir, path.resolve(projectDir, "..", ".."), protoId, screen, {}, deps);
      if (!r.ok) continue;
      for (const width of WIDTHS) {
        const page = await browser.newPage({ viewport: { width, height: 900 } });
        try {
          await page.route(/^https?:/, (route) => route.abort()); // the preview links a CDN; never wait for the network
          await page.setContent(r.html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/i, ""), { waitUntil: "domcontentloaded", timeout: 10000 });
          await page.addStyleTag({ content: SHOW_ALL });
          const { overflow } = await page.evaluate(pageChecks, { maxItems: 6 });
          if (overflow.scrolls || overflow.offenders.length) {
            findings.push({ screen, width, offenders: overflow.offenders.map((o) => `${o.element} (borda direita em ${o.right}px)`) });
          }
        } finally {
          await page.close();
        }
      }
    }
  } catch {
    return [];
  } finally {
    await closeQuickly(browser);
  }
  return findings;
}

/** @param {Array<{ screen: string, width: number, offenders: string[] }>} findings */
function layoutMessage(findings) {
  const lines = findings.map((f) => `- tela "${f.screen}" a ${f.width}px: ${f.offenders.slice(0, 4).join(", ") || "a página rola na horizontal"}`);
  return `Layout com conteúdo fora da tela, conclusão adiada. Corrija com atelier_patch_styles ou reescrevendo a tela (grid com minmax(0,1fr), min-width:0, campos com width:100%) e chame atelier_complete de novo:\n${lines.join("\n")}`;
}

module.exports = { checkLayout, layoutMessage };
