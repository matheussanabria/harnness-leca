// @ts-check
"use strict";
/**
 * Browser job worker (EP-31.02, ADR-022 decisions 1, 8 and 9). Runs inside the engine host: takes script jobs from
 * the SQLite queue by priority, runs each in its own browser context with the job timeout, writes every step to the
 * journal before anyone reads it, and ends the job succeeded, failed, cancelled, requires_input or interrupted.
 * A job is never retried here; a person queues it again (31.01 lifecycle).
 */
const path = require("path");
const { openSession } = require("./browser-session");

const POLL_MS = 500;
const DEFAULT_CONCURRENCY = 2;
const MAX_EVENT_TEXT = 20_000;

/**
 * @param {{
 *   repo: ReturnType<typeof import("../../db/repos/browser-jobs.repo").createBrowserJobsRepo>,
 *   pool: ReturnType<typeof import("./browser-launch").createBrowserPool>,
 *   jobsDir: string, concurrency?: number, pollMs?: number,
 *   open?: typeof openSession, log?: (msg: string) => void, refusing?: () => boolean, othersActive?: () => number,
 *   policy?: ReturnType<typeof import("./browser-policy").createPolicy>,
 * }} options refusing: true while the host drains for a restart (no new job is taken)
 */
function createBrowserWorker(options) {
  const { repo, pool, jobsDir } = options;
  const concurrency = options.concurrency ?? (Number(process.env.HARNESS_BROWSER_CONCURRENCY) || DEFAULT_CONCURRENCY);
  const open = options.open || openSession;
  const log = options.log || ((m) => console.log(`[browser-worker] ${m}`));
  /** @type {Map<string, { abort: (reason: "cancel" | "interrupt" | "timeout") => void, done: Promise<void> }>} */
  const active = new Map();
  /** @type {NodeJS.Timeout | null} */
  let timer = null;
  let paused = false;

  /**
   * @param {import("../../db/repos/browser-jobs.repo").BrowserJobRow} row
   */
  async function runJob(row) {
    let seq = row.lastSeq + 1;
    /** @param {Record<string, unknown>} e */
    const emit = (e) => repo.appendEvents(row.id, [{ seq: seq++, at: Date.now(), ...e }]);
    /** @type {"cancel" | "interrupt" | "timeout" | null} */
    let stopReason = null;
    /** @type {(reason: any) => void} */
    let rejectStop = () => {};
    const stopped = new Promise((_, reject) => { rejectStop = reject; });
    stopped.catch(() => {});
    const abort = (/** @type {"cancel" | "interrupt" | "timeout"} */ reason) => { if (!stopReason) { stopReason = reason; rejectStop(reason); } };
    const timeout = setTimeout(() => abort("timeout"), row.timeoutMs);
    /** @type {{ context: any, release: () => Promise<void> } | null} */
    let lease = null;
    /** @type {Promise<{ context: any, release: () => Promise<void> }> | null} */
    let leasing = null;
    const extracts = /** @type {Record<string, unknown>} */ ({});
    const files = /** @type {string[]} */ ([]);
    let finished = false;
    const end = (/** @type {string} */ status, /** @type {any} */ extra = {}) => {
      if (finished) return;
      finished = true;
      const { url, ...rest } = extra;
      emit({ type: "end", status, code: extra.code, ...(url ? { url } : {}) });
      repo.setStatus(row.id, status, { ...rest, result: { extracts, files } });
    };
    const done = (async () => {
      try {
        repo.setStatus(row.id, "running");
        emit({ type: "started", mode: row.mode, startUrl: row.startUrl });
        leasing = pool.newContext();
        lease = await Promise.race([leasing, stopped]);
        const session = await Promise.race([open({ context: /** @type {any} */ (lease).context, allowDomains: row.spec.allowDomains, dir: path.join(jobsDir, row.id), policy: options.policy }), stopped]);
        await Promise.race([session.run({ op: "goto", url: row.startUrl }), stopped]);
        const steps = row.spec.steps || [];
        for (let i = 0; i < steps.length; i++) {
          const step = steps[i];
          const t0 = Date.now();
          const data = await Promise.race([session.run(step), stopped]);
          if (step.submits) repo.setProgress(row.id, { submitted: true });
          repo.setProgress(row.id, { stepIndex: i + 1 });
          if (data.name !== undefined) extracts[String(data.name)] = data.value;
          if (data.file) files.push(String(data.file));
          const snapshot = typeof data.snapshot === "string" ? data.snapshot.slice(0, MAX_EVENT_TEXT) : undefined;
          emit({ type: "step", index: i, step, ms: Date.now() - t0, ...(snapshot ? { snapshot } : {}), ...(data.file ? { file: data.file } : {}) });
        }
        await Promise.race([Promise.resolve(session.check?.()), stopped]);
        end("succeeded");
      } catch (error) {
        const e = /** @type {any} */ (error);
        if (stopReason === "cancel") end("cancelled", { code: "cancelled" });
        else if (stopReason === "interrupt") end("interrupted", { code: "host_restart" });
        else if (stopReason === "timeout") end("failed", { code: "timeout", error: `job exceeded ${row.timeoutMs} ms` });
        else {
          if (e && e.file) files.push(String(e.file));
          const why = { code: (e && e.code) || "failed", error: String((e && e.message) || e).slice(0, 500), url: e && e.url };
          end(e && e.requiresInput ? "requires_input" : "failed", why);
        }
      } finally {
        clearTimeout(timeout);
        // A stop can win the race while the context is still opening: close it once it exists.
        if (!lease && leasing) lease = await leasing.catch(() => null);
        if (lease) await lease.release();
        active.delete(row.id);
      }
    })();
    active.set(row.id, { abort, done });
    return done;
  }

  function pump() {
    if (paused || options.refusing?.()) return;
    // EP-31.05: open interactive sessions take slots too.
    while (active.size + (options.othersActive?.() || 0) < concurrency) {
      const row = repo.nextQueued({ mode: "script" });
      if (!row) return;
      runJob(row).catch((error) => log(`job ${row.id} crashed: ${(error && error.message) || error}`));
    }
  }

  return {
    /** Marks jobs left by a previous process as interrupted, then polls the queue. */
    start(pollMs = options.pollMs ?? POLL_MS) {
      const n = repo.markInterruptedAtBoot();
      if (n) log(`${n} job(s) of a previous process marked interrupted`);
      timer = setInterval(pump, pollMs);
      timer.unref?.();
      pump();
    },
    /** Takes queued work now (after a new job) instead of waiting for the next poll. */
    kick: pump,
    /** Stops taking new jobs (host drain); running ones continue. */
    pause() { paused = true; },
    resume() { paused = false; pump(); },
    /** @param {string} id @returns {{ ok: boolean, code?: string, message?: string }} */
    cancel(id) {
      const run = active.get(id);
      if (run) { run.abort("cancel"); return { ok: true }; }
      const r = repo.setStatus(id, "cancelled", { code: "cancelled" });
      return r.ok ? { ok: true } : { ok: false, code: r.code, message: r.message };
    },
    /** Ends a running job as interrupted (forced host restart). @param {string} id */
    interrupt(id) { active.get(id)?.abort("interrupt"); },
    activeIds: () => [...active.keys()],
    /** Resolves when the listed (or all) running jobs end. @param {string[]} [ids] */
    async settle(ids) { await Promise.all((ids || [...active.keys()]).map((id) => active.get(id)?.done)); },
    async stop() { if (timer) clearInterval(timer); timer = null; paused = true; },
  };
}

module.exports = { createBrowserWorker, DEFAULT_CONCURRENCY };
