// @ts-check
"use strict";
// Static site to native import, step 4: finds the screens of a static site by clicking its navigation controls
// (hash links, menu buttons) from a fresh page, then captures each screen with the same extractor the DC importer uses.
const crypto = require("crypto");
const { extractScreenInPage } = require("../dc-native/dc-native-page-extract");
const { scanInPage, signatureInPage, imagesToBackgroundsInPage } = require("./site-native-page-scan");
const { inlineLocalUrls, readStylesheets } = require("./site-native-localize");
const { serveSite } = require("./site-native-static-server");

const LIMITS = { screens: 24, clicks: 70, ms: 150000, perGroup: 3 };
const SETTLE_MS = 350;

/** @param {string} text */
function slug(text) {
  return String(text).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
}

/** @param {{ hash: string, text: string, count: number }} s */
function sigOf(s) { return `${s.hash}|${crypto.createHash("sha1").update(s.text).digest("hex")}`; }

/** First path segment of a route: "p/p01" and "p/p02" are the same kind of screen. @param {string} hash */
function groupOf(hash) { return hash.split(/[/?]/)[0]; }

/** Closing Playwright can hang on Windows: wait 3 s, then end the process. @param {any} browser */
async function closeQuickly(browser) {
  await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 3000))]);
  try { browser.process()?.kill(); } catch { /* already gone */ }
}

/**
 * @param {{ siteDir: string, viewport?: { width: number, height: number }, limits?: Partial<typeof LIMITS> }} input
 * @param {{ launchBrowser?: Function }} [deps]
 */
async function captureSite(input, deps = {}) {
  const launch = deps.launchBrowser || require("../../../../tools/atelier-pilot/lib/browser").launchBrowser;
  const limits = { ...LIMITS, ...input.limits };
  const site = await serveSite(input.siteDir);
  const { browser } = await launch();
  const context = await browser.newContext({ viewport: input.viewport || { width: 1280, height: 900 } });
  const warnings = /** @type {string[]} */ ([]);
  const started = Date.now();
  /** @param {string[]} steps clicks to replay from a fresh load */
  const open = async (steps) => {
    const page = await context.newPage();
    await page.route("**/*", (route) => (route.request().url().startsWith(site.origin) ? route.continue() : route.abort()));
    await page.goto(`${site.origin}/`, { waitUntil: "load" });
    await page.waitForTimeout(SETTLE_MS);
    for (const key of steps) { await page.evaluate(scanInPage, { click: key }); await page.waitForTimeout(SETTLE_MS); }
    return page;
  };
  try {
    // Discovery: a state is a distinct route/text. keyTarget remembers where each control leads.
    /** @type {Array<{ id: string, steps: string[], sig: string, hash: string }>} */
    const states = [];
    /** @type {Record<string, string>} */
    const keyTarget = {};
    const usedIds = new Set();
    const uniqueId = (/** @type {string} */ want) => { let id = slug(want) || "tela"; for (let n = 2; usedIds.has(id); n += 1) id = `${slug(want) || "tela"}-${n}`; usedIds.add(id); return id; };
    const home = await open([]);
    const homeSig = await home.evaluate(signatureInPage);
    states.push({ id: uniqueId(homeSig.hash || "inicio"), steps: [], sig: sigOf(homeSig), hash: homeSig.hash });
    await home.close();
    let clicks = 0;
    let stopped = false;
    for (let i = 0; i < states.length && states.length < limits.screens; i += 1) {
      const page = await open(states[i].steps);
      const candidates = (await page.evaluate(scanInPage, {})).sort((a, b) => Number(!!b.rank) - Number(!!a.rank)).slice(0, 30);
      await page.close();
      if (stopped) break;
      for (const c of candidates) {
        if (keyTarget[c.key] !== undefined) continue;
        if (clicks >= limits.clicks || states.length >= limits.screens || Date.now() - started > limits.ms) { stopped = true; break; }
        clicks += 1;
        const probe = await open([...states[i].steps, c.key]);
        const sig = await probe.evaluate(signatureInPage);
        await probe.close();
        // A site that routes by hash: the route is the screen (filters and dialogs do not change it). Otherwise: the visible text.
        const routed = states.some((s) => s.hash) || !!sig.hash;
        const known = states.find((s) => (s.sig === sigOf(sig) || (routed && s.hash === sig.hash)));
        if (known) { keyTarget[c.key] = known.id; continue; }
        if (sig.hash && states.filter((s) => groupOf(s.hash) === groupOf(sig.hash)).length >= limits.perGroup) { keyTarget[c.key] = states.find((s) => groupOf(s.hash) === groupOf(sig.hash))?.id || states[0].id; continue; }
        const next = { id: uniqueId(sig.hash || c.label), steps: [...states[i].steps, c.key], sig: sigOf(sig), hash: sig.hash };
        states.push(next);
        keyTarget[c.key] = next.id;
      }
    }

    if (stopped) warnings.push("Navigation exploration stopped at its limit; some screens may be missing.");
    if (states.some((s) => s.hash)) {
      // With hash routing, a second state without a route is the landing page again (for example after a toggle).
      for (let i = states.length - 1; i > 0; i -= 1) {
        if (states[i].hash) continue;
        for (const [k, v] of Object.entries(keyTarget)) if (v === states[i].id) keyTarget[k] = states[0].id;
        states.splice(i, 1);
      }
    }

    // Capture: replay to each state, mark the navigation controls, flatten images, extract.
    const screens = [];
    const errors = [];
    let pidStart = 1;
    for (const state of states) {
      let page;
      try {
        page = await open(state.steps);
        await page.evaluate(scanInPage, { map: keyTarget });
        await page.evaluate(imagesToBackgroundsInPage);
        const out = await page.evaluate(extractScreenInPage, { screenIds: states.map((s) => s.id), rootSelector: "body", chromeWords: ["__none__"], pidStart });
        if (!out.html) { errors.push(`${state.id}: ${out.warnings.join(" ")}`); continue; }
        const hrefs = await page.evaluate(() => [...document.querySelectorAll("link[rel=stylesheet]")].map((l) => /** @type {any} */ (l).href));
        const localWarnings = /** @type {string[]} */ ([]);
        const rules = out.rules.map((r) => ({ pid: r.pid, style: inlineLocalUrls(r.style, `${site.origin}/`, site, localWarnings) }));
        const headStyles = [...readStylesheets(hrefs, site, localWarnings), ...out.headStyles.map((css) => inlineLocalUrls(css, `${site.origin}/`, site, localWarnings))];
        screens.push({ id: state.id, ...out, rules, headStyles, warnings: [...out.warnings, ...localWarnings], pidStart });
        pidStart += out.pidCount;
      } catch (err) {
        errors.push(`${state.id}: ${String(/** @type {Error} */ (err).message).split("\n")[0]}`);
      } finally {
        await page?.close().catch(() => {});
      }
    }
    return { screens, errors: [...errors, ...warnings], discovered: states.map((s) => s.id) };
  } finally {
    await closeQuickly(browser);
    await site.close();
  }
}

module.exports = { captureSite, slug, LIMITS };
