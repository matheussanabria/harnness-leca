// @ts-check
"use strict";
/**
 * One shared headless browser for the browser worker (EP-31.02, ADR-022 decision 3). Each job gets its own context.
 * The browser starts on first use (installed Chrome, then Edge: tools/atelier-pilot/lib/browser.js) and closes after
 * it has been idle for a while, so an idle host holds no browser process. Every context goes through the filtering
 * proxy of the operator policy and runs without service workers, which would bypass the document guard (EP-31.06).
 */

const { createPolicy } = require("./browser-policy");
const { startPolicyProxy } = require("./browser-proxy");

const IDLE_CLOSE_MS = 2 * 60 * 1000;

/** @typedef {import("playwright-core").Browser} Browser */

class BrowserUnavailable extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.code = "browser_unavailable";
  }
}

/**
 * @param {{ launch?: () => Promise<{ browser: Browser }>, idleCloseMs?: number,
 *   policy?: ReturnType<typeof createPolicy> }} [options] launch is replaced in tests
 */
function createBrowserPool(options = {}) {
  const launch = options.launch || (() => require("../../../../tools/atelier-pilot/lib/browser").launchBrowser());
  const idleMs = options.idleCloseMs ?? IDLE_CLOSE_MS;
  const policy = options.policy || createPolicy();
  /** @type {ReturnType<typeof startPolicyProxy> | null} */
  let proxying = null;
  /** @type {Promise<Browser> | null} */
  let starting = null;
  let open = 0;
  /** @type {NodeJS.Timeout | null} */
  let idleTimer = null;

  async function browser() {
    if (!starting) {
      starting = launch().then(({ browser: b }) => {
        b.on("disconnected", () => { starting = null; });
        return b;
      }).catch((error) => {
        starting = null;
        throw new BrowserUnavailable(String((error && error.message) || error).split("\n")[0]);
      });
    }
    return starting;
  }

  function proxy() {
    if (!proxying) proxying = startPolicyProxy(policy).catch((error) => { proxying = null; throw error; });
    return proxying;
  }

  function scheduleIdleClose() {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => { if (open === 0) close(); }, idleMs);
    idleTimer.unref?.();
  }

  async function close() {
    const pending = starting;
    const filtering = proxying;
    starting = null;
    proxying = null;
    if (pending) await pending.then((b) => b.close()).catch(() => {});
    if (filtering) await filtering.then((p) => p.close()).catch(() => {});
  }

  return {
    /**
     * A fresh isolated context; call release() when the job ends.
     * @param {import("playwright-core").BrowserContextOptions} [contextOptions]
     */
    async newContext(contextOptions = {}) {
      // Reserve the slot before any await, so the idle close never runs while a context is being opened.
      open += 1;
      if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
      let context;
      try {
        const b = await browser();
        const { url } = await proxy();
        context = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, ...contextOptions, serviceWorkers: "block", proxy: { server: url } });
      } catch (error) {
        open -= 1;
        if (open === 0) scheduleIdleClose();
        throw error;
      }
      let released = false;
      return {
        context,
        async release() {
          if (released) return;
          released = true;
          open -= 1;
          await context.close().catch(() => {});
          if (open === 0) scheduleIdleClose();
        },
      };
    },
    close,
  };
}

module.exports = { createBrowserPool, BrowserUnavailable };
