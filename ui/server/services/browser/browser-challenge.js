// @ts-check
"use strict";
/**
 * Pages that need a person (EP-31.06 RF7 and RF8, ADR-022 decision 9): HTTP authentication, CAPTCHA and login forms.
 * The signals are objective (response status, known challenge widgets, a visible password field). Nothing tries to
 * answer or bypass a challenge.
 */
const { LOCAL_HOSTS } = require("./browser-job-url");
const { safeAddress } = require("./browser-guard");

const CAPTCHA = [
  'iframe[src*="recaptcha/"]:not([src*="size=invisible"])',
  'iframe[src*="hcaptcha.com"]',
  'iframe[src*="challenges.cloudflare.com"]',
  '.g-recaptcha:not([data-size="invisible"])',
  ".h-captcha",
  ".cf-turnstile",
].join(", ");
const PASSWORD = 'input[type="password"]';
// A frame whose document was refused by the guard (a third-party map) has no execution context, and a locator count()
// on it never answers. Such a frame cannot show a CAPTCHA or a login, so each check is limited and gives up as "no".
const FRAME_CHECK_MS = 2_000;
const MESSAGES = {
  auth_challenge: "the server asks for HTTP authentication",
  captcha_detected: "the page shows a CAPTCHA challenge",
  login_required: "the page asks for a login",
  password_value_refused: "a password cannot be typed in plain text outside localhost",
};

/** Local pages may be logged into with plain values (fixtures and local apps). @param {string} url */
function isLocalPage(url) {
  try { return LOCAL_HOSTS.includes(new URL(url).hostname.toLowerCase()); } catch { return false; }
}

/**
 * @param {import("playwright-core").Page} page
 * @param {{ trusted?: (url: string) => boolean }} [options] trusted: pages where a login form does not stop the job
 */
function watchChallenges(page, options = {}) {
  const trusted = options.trusted || isLocalPage;
  let auth = false;
  page.on("response", (res) => {
    if (res.request().isNavigationRequest() && res.frame() === page.mainFrame()) auth = [401, 407].includes(res.status());
  });

  /** @param {keyof typeof MESSAGES} code */
  const found = (code) => ({ code, message: `${MESSAGES[code]} at ${safeAddress(page.url())}`, url: safeAddress(page.url()) });

  /** @param {import("playwright-core").Locator} locator @param {number} ms @returns {Promise<number>} 0 when it does not answer in time */
  function countWithin(locator, ms) {
    /** @type {NodeJS.Timeout | undefined} */
    let timer;
    const giveUp = new Promise((resolve) => { timer = setTimeout(() => resolve(0), ms); });
    return Promise.race([locator.count(), giveUp]).finally(() => clearTimeout(timer));
  }

  /** @param {string} selector @param {(url: string) => boolean} [skip] */
  async function visible(selector, skip) {
    for (const frame of page.frames()) {
      const isMain = frame === page.mainFrame();
      if (frame.isDetached() || (!isMain && !frame.url()) || skip?.(isMain ? page.url() : frame.url())) continue;
      try {
        if (await countWithin(frame.locator(selector).filter({ visible: true }), FRAME_CHECK_MS)) return true;
      } catch (error) {
        if (!frame.isDetached() && !/context was destroyed|navigat/i.test(String(error))) throw error;
      }
    }
    return false;
  }

  return {
    /** HTTP authentication or CAPTCHA: stops the job as soon as it appears. */
    async blocking() {
      if (auth) return found("auth_challenge");
      return (await visible(CAPTCHA)) ? found("captcha_detected") : null;
    },
    /** A password about to be typed in plain text on a page that is not trusted. */
    plainPassword: () => (trusted(page.url()) ? null : found("password_value_refused")),
    /**
     * A login form on a page that is not trusted stops the job before the next step, or at its end.
     * @param {any} [step] @param {() => Promise<boolean>} [targetsPassword] true when the step fills a password field
     */
    async login(step, targetsPassword) {
      if (!(await visible(PASSWORD, trusted))) return null;
      if (step?.op === "fill" && targetsPassword && (await targetsPassword())) {
        // A vault reference is answered by the session itself (secret_unavailable until EP-31.03).
        return step.secret ? null : found("password_value_refused");
      }
      return found("login_required");
    },
  };
}

module.exports = { watchChallenges, isLocalPage };
