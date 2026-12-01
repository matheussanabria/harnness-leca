// @ts-check
"use strict";
/**
 * Document guard of one browser context (EP-31.02, hardened by EP-31.06 RF1, RF4 and RF5). A document is loaded only
 * when its host is in the job allow list and the operator policy accepts it:
 *  - context.route covers the first request of every navigation;
 *  - a DevTools Fetch session covers each redirect hop before its destination receives anything (route() does not);
 *  - new windows are never loaded: the session reads only its own page, and a popup would escape the redirect check.
 * A refusal on the job page or on a new window outside the list is recorded for the session to report; a refused frame
 * is only left unloaded.
 */
const { hostAllowed } = require("./browser-job-url");

/** Address without query or fragment, which may carry typed values. @param {string} url */
function safeAddress(url) {
  try {
    const u = new URL(url);
    return u.origin === "null" ? u.protocol : `${u.origin}${u.pathname}`;
  } catch {
    return "unparsable address";
  }
}

/** @typedef {{ code: string, message: string, url: string }} Refusal */

/**
 * @param {{ context: import("playwright-core").BrowserContext, page: import("playwright-core").Page, allowDomains: string[],
 *   policy: ReturnType<typeof import("./browser-policy").createPolicy> }} options
 */
async function installGuard({ context, page, allowDomains, policy }) {
  /** @type {Refusal | null} */
  let blocked = null;
  const record = (/** @type {Refusal} */ refusal) => { blocked = blocked || refusal; };

  /** @param {string} url */
  const inList = (url) => {
    try { return hostAllowed(new URL(url).hostname.toLowerCase(), allowDomains); } catch { return false; }
  };

  /** @param {string} url @returns {Promise<Refusal | null>} */
  async function refusal(url) {
    const address = safeAddress(url);
    if (!inList(url)) {
      let host = address;
      try { host = new URL(url).hostname || address; } catch { /* keep the address */ }
      return { code: "domain_blocked", message: `navigation to "${host}" is outside allowDomains`, url: address };
    }
    try {
      const verdict = await policy.checkUrl(url);
      if (verdict.ok) return null;
      const code = verdict.code === "policy_unavailable" ? "policy_unavailable" : "policy_blocked";
      return { code, message: verdict.message, url: address };
    } catch {
      return { code: "policy_unavailable", message: "the browser policy check failed", url: address };
    }
  }

  await context.route("**/*", async (route) => {
    const req = route.request();
    if (!req.isNavigationRequest()) return route.continue().catch(() => {});
    let frame = null;
    try { frame = req.frame(); } catch { /* a new window has no frame yet */ }
    const ownPage = frame !== null && frame.page() === page;
    const verdict = await refusal(req.url());
    if (verdict && (!ownPage || frame === page.mainFrame())) record(verdict);
    if (verdict || !ownPage) return route.abort("blockedbyclient").catch(() => {});
    return route.continue().catch(() => {});
  });

  const cdp = await context.newCDPSession(page);
  const mainFrameId = (await cdp.send("Page.getFrameTree")).frameTree.frame.id;
  cdp.on("Fetch.requestPaused", async (event) => {
    const requestId = event.requestId;
    const verdict = event.redirectedRequestId ? await refusal(event.request.url) : null;
    if (verdict && event.frameId === mainFrameId) record(verdict);
    const sent = verdict
      ? cdp.send("Fetch.failRequest", { requestId, errorReason: "BlockedByClient" })
      : cdp.send("Fetch.continueRequest", { requestId });
    sent.catch(() => {}); // the page or the context closed meanwhile
  });
  await cdp.send("Fetch.enable", { patterns: [{ resourceType: "Document", requestStage: "Request" }] });

  // Backstop: a document of the job page that is outside the list in spite of the two checks above is left at once.
  page.on("framenavigated", (frame) => {
    if (frame !== page.mainFrame() || !/^https?:/.test(frame.url()) || inList(frame.url())) return;
    record({ code: "domain_blocked", message: `navigation to "${new URL(frame.url()).hostname}" is outside allowDomains`, url: safeAddress(frame.url()) });
    page.goto("about:blank").catch(() => {});
  });

  /** Removes frames whose document is not allowed, so their text never reaches a snapshot or an extract. */
  async function pruneFrames() {
    for (const frame of page.frames()) {
      const url = frame.url();
      if (frame === page.mainFrame() || frame.isDetached() || !/^(https?:|chrome-error:)/.test(url) || inList(url)) continue;
      const element = await frame.frameElement().catch(() => null);
      if (element) await element.evaluate((el) => /** @type {any} */ (el).remove()).catch(() => {});
    }
  }

  return {
    pruneFrames,
    /** @returns {Refusal | null} the pending refusal, which is cleared */
    take() { const out = blocked; blocked = null; return out; },
  };
}

module.exports = { installGuard, safeAddress };
