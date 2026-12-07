// @ts-check
"use strict";
/**
 * One browser session of a job (EP-31.02): a page in an isolated context that runs browser-job@1 steps.
 * The same session serves script jobs (the worker loops over the steps) and, later, interactive jobs (31.05 sends
 * steps one by one). Documents are loaded only through browser-guard.js (allow list and operator policy), the session
 * stops on pages that need a person (browser-challenge.js) and a snapshot is fenced as untrusted data (EP-31.06).
 */
const fs = require("fs");
const path = require("path");
const { fence } = require("./browser-fence");
const { installGuard } = require("./browser-guard");
const { watchChallenges } = require("./browser-challenge");
const { createPolicy } = require("./browser-policy");

const STEP_TIMEOUT_MS = 30_000;
// The AI snapshot waits for the page to go quiet, and with no timeout it waits for ever on a page that never does
// (an autoplay carousel): the step then hangs until the job timeout. With a limit it returns the full snapshot.
const SNAPSHOT_SETTLE_MS = 3_000;
const SAFE_EXT_RE = /^\.[a-z0-9]{1,8}$/i;
// A refusal triggered by the last step (a new window, a redirect) may arrive just after it.
const SETTLE_MS = 300;

class StepError extends Error {
  /** @param {string} code @param {string} message @param {{ requiresInput?: boolean, url?: string, file?: string }} [opts] */
  constructor(code, message, opts = {}) {
    super(message);
    this.code = code;
    this.requiresInput = opts.requiresInput === true;
    this.url = opts.url;
    this.file = opts.file;
  }
}

/**
 * @param {{ context: import("playwright-core").BrowserContext, allowDomains: string[], dir: string, stepTimeoutMs?: number,
 *   policy?: ReturnType<typeof createPolicy>, trustedLogin?: (url: string) => boolean }} options
 *   dir: the job folder where screenshots and downloads are written; trustedLogin is replaced in tests
 */
async function openSession({ context, allowDomains, dir, stepTimeoutMs = STEP_TIMEOUT_MS, policy = createPolicy(), trustedLogin }) {
  context.setDefaultTimeout(stepTimeoutMs);
  const page = await context.newPage();
  const guard = await installGuard({ context, page, allowDomains, policy });
  const challenges = watchChallenges(page, { trusted: trustedLogin });

  /** @param {any} t */
  function locate(t) {
    if (t.ref) return page.locator(`aria-ref=${t.ref}`);
    if (t.role) return page.getByRole(t.role, t.name ? { name: t.name } : {});
    if (t.label) return page.getByLabel(t.label);
    if (t.text) return page.getByText(t.text).first();
    return page.locator(t.css);
  }

  /** @param {string} name @param {string} ext */
  function outFile(name, ext) {
    fs.mkdirSync(dir, { recursive: true });
    return { rel: `${name}${ext}`, abs: path.join(dir, `${name}${ext}`) };
  }

  // A refused navigation stays recorded until reported: a click may trigger it without throwing, or just after.
  function throwIfBlocked() {
    const refusal = guard.take();
    if (refusal) throw new StepError(refusal.code, refusal.message, { url: refusal.url });
  }

  /** Stops the job for a person, keeping a screenshot of what was found. @param {{ code: string, message: string, url: string } | null} found */
  async function stopFor(found) {
    if (!found) return;
    const f = outFile("challenge", ".png");
    const saved = await page.screenshot({ path: f.abs }).then(() => true, () => false);
    throw new StepError(found.code, found.message, { requiresInput: true, url: found.url, ...(saved ? { file: f.rel } : {}) });
  }

  /** True when typing into this element reaches a password field, also through its label. @param {import("playwright-core").Locator} field */
  const isPasswordField = (field) => field.evaluate((el) => {
    const control = el instanceof HTMLInputElement ? el : /** @type {any} */ (el.closest("label"))?.control;
    return control?.type === "password";
  });

  /** @param {any} step */
  async function isPasswordTarget(step) {
    const field = locate(step.target).first();
    return (await field.count()) > 0 && isPasswordField(field);
  }

  /** The field may appear only while the fill waits for it, so it is checked again right before typing. @param {any} step */
  async function fill(step) {
    const field = locate(step.target);
    await field.waitFor();
    if (await isPasswordField(field)) await stopFor(challenges.plainPassword());
    await field.fill(step.value);
  }

  /** @param {unknown} error @returns {StepError} */
  function asStepError(error) {
    if (error instanceof StepError) return error;
    const msg = String((error && /** @type {any} */ (error).message) || error).split("\n")[0];
    const timedOut = /Timeout \d+ms exceeded/.test(msg) || /TimeoutError/.test(String(error && /** @type {any} */ (error).name));
    return new StepError(timedOut ? "step_timeout" : "step_failed", msg);
  }

  /**
   * Checks the page before and after the action. A login form stops the job before the next step (or at its end);
   * CAPTCHA and HTTP authentication stop it as soon as they appear.
   * @param {() => Promise<any>} fn @param {{ step?: any, final?: boolean }} [about]
   */
  async function guarded(fn, { step, final } = {}) {
    throwIfBlocked();
    let out;
    try {
      await stopFor(await challenges.blocking());
      if (step || final) await stopFor(await challenges.login(step, step && (() => isPasswordTarget(step))));
      out = await fn();
    } catch (error) {
      throwIfBlocked();
      if (!(error instanceof StepError)) await stopFor(await challenges.blocking().catch(() => null));
      throw asStepError(error);
    }
    throwIfBlocked();
    await stopFor(await challenges.blocking().catch((error) => { throw asStepError(error); }));
    return out;
  }

  /**
   * Runs one validated step. Returns the data the step produced, if any.
   * @param {any} step
   * @returns {Promise<Record<string, unknown>>}
   */
  async function run(step) {
    return guarded(async () => {
      if (step.op === "snapshot" || step.op === "extract") await guard.pruneFrames();
      switch (step.op) {
        case "goto": await page.goto(step.url); return {};
        case "click": await locate(step.target).click(); return {};
        case "fill":
          if (step.secret) throw new StepError("secret_unavailable", "the secret vault arrives in EP-31.03", { requiresInput: true });
          await fill(step); return {};
        case "select": await locate(step.target).selectOption(step.value); return {};
        case "press":
          if (step.target) await locate(step.target).press(step.key); else await page.keyboard.press(step.key);
          return {};
        case "waitFor": {
          const opts = step.timeoutMs ? { timeout: step.timeoutMs } : {};
          if (step.target) await locate(step.target).waitFor(opts); else await page.getByText(step.text).first().waitFor(opts);
          return {};
        }
        case "snapshot": {
          const body = await page.locator("body").ariaSnapshot({ mode: "ai", timeout: SNAPSHOT_SETTLE_MS });
          // The title is page text too, so it goes inside the fence.
          const title = (await page.title()).replace(/s+/g, " ").slice(0, 200);
          return { snapshot: fence(new URL(page.url()).origin, `page title: ${title}
${body}`) };
        }
        case "screenshot": {
          const f = outFile(step.name, ".png");
          await page.screenshot({ path: f.abs });
          return { file: f.rel };
        }
        case "extract": {
          const loc = step.target ? locate(step.target) : page.locator(step.as === "table" ? "table" : "body").first();
          const value = step.as === "table"
            ? await loc.evaluate((el) => Array.from(el.querySelectorAll("tr")).map((tr) => Array.from(tr.querySelectorAll("th,td")).map((c) => (c.textContent || "").trim())))
            : (await loc.innerText()).trim();
          return { name: step.name, value };
        }
        case "download": {
          const [download] = await Promise.all([page.waitForEvent("download"), locate(step.target).click()]);
          const ext = path.extname(download.suggestedFilename() || "");
          const f = outFile(step.name, SAFE_EXT_RE.test(ext) ? ext.toLowerCase() : ".bin");
          await download.saveAs(f.abs);
          return { file: f.rel };
        }
        default: throw new StepError("invalid_op", `unknown op ${step.op}`);
      }
    }, { step });
  }

  /** Last look before a job ends as succeeded. */
  async function check() {
    await page.waitForTimeout(SETTLE_MS);
    await guarded(async () => {}, { final: true });
  }

  return { page, run, check, url: () => page.url() };
}

module.exports = { openSession, StepError, fence };
