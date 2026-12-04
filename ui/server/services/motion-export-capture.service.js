// @ts-check
"use strict";
/**
 * Capture side of a motion export (EP-24.05): opens the rendered screen of the harness itself at top level, waits for
 * fonts and images (window.__harnessMotion.ready, EP-24.02), then seeks frame by frame and screenshots each one.
 * The page may only load its own origin and the font/icon CDNs the sandbox CSP already allows.
 */

const CDN_ORIGINS = ["https://cdnjs.cloudflare.com", "https://fonts.googleapis.com", "https://fonts.gstatic.com"];

/**
 * @param {import("playwright-core").Browser} browser
 * @param {{ url: string, width: number, height: number, scale: number }} options
 */
async function openScreen(browser, { url, width, height, scale }) {
  const own = new URL(url).origin;
  const allowed = new Set([own, ...CDN_ORIGINS]);
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale });
  const page = await context.newPage();
  await page.route("**/*", (route) => {
    const target = route.request().url();
    if (target.startsWith("data:") || target.startsWith("blob:")) return route.continue();
    let origin = "";
    try { origin = new URL(target).origin; } catch { /* invalid URL */ }
    return allowed.has(origin) ? route.continue() : route.abort();
  });
  const response = await page.goto(url, { waitUntil: "load", timeout: 30000 });
  if (!response || !response.ok()) throw new Error(`Render failed (${response ? response.status() : "no response"}).`);
  const hasRuntime = await page.evaluate(() => Boolean(/** @type {any} */ (window).__harnessMotion));
  if (!hasRuntime) throw new Error("The screen has no valid timeline (the motion runtime was not injected).");
  await page.evaluate(() => /** @type {any} */ (window).__harnessMotion.ready);
  return {
    /** @returns {Promise<number>} */
    duration: () => page.evaluate(() => /** @type {any} */ (window).__harnessMotion.duration()),
    /**
     * Seeks to `ms` (the runtime waits two animation frames) and returns a PNG of the viewport; `transparent` keeps
     * the page background see-through (video captions, EP-27.06).
     * @param {number} ms @param {{ transparent?: boolean }} [shotOptions]
     */
    shot: async (ms, shotOptions) => {
      await page.evaluate((t) => /** @type {any} */ (window).__harnessMotion.seek(t), ms);
      return page.screenshot({ type: "png", animations: "allow", caret: "initial", ...(shotOptions?.transparent ? { omitBackground: true } : {}) });
    },
    /**
     * Runs `fn(arg)` in the page (the DOM lint seeks and reads rects and styles in one call, EP-30.17 F3b).
     * @param {(arg: any) => any} fn serialised into the page: it must not use outer variables @param {unknown} [arg]
     */
    measure: (fn, arg) => page.evaluate(fn, arg),
    close: () => context.close().catch(() => undefined),
  };
}

module.exports = { openScreen, CDN_ORIGINS };
