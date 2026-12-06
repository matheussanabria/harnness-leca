// @ts-check
"use strict";
/**
 * Interactive browser sessions (EP-31.05). An agent sends steps one at a time through the MCP server; the first step
 * opens a context on the job's start URL and later steps reuse the same page. One step at a time per job.
 * A failing step (target not found, step timeout) is returned to the agent and the session goes on; a blocked
 * domain or a secret ends the job. The session ends with finish, cancel, the job timeout or an idle limit.
 */
const path = require("path");
const { openSession } = require("./browser-session");
const { safeAddress } = require("./browser-guard");
const { validateStep, redactStep } = require("./browser-job-steps");

const IDLE_MS = 5 * 60 * 1000;
const MAX_SESSIONS = 4;
const MAX_EVENT_TEXT = 20_000;
const ENDING_CODES = ["domain_blocked", "policy_blocked", "policy_unavailable"];

/**
 * @param {{ repo: any, pool: any, jobsDir: string, open?: typeof openSession, idleMs?: number, maxSessions?: number,
 *   policy?: ReturnType<typeof import("./browser-policy").createPolicy> }} options
 */
function createInteractiveSessions(options) {
  const { repo, pool, jobsDir } = options;
  const open = options.open || openSession;
  const idleMs = options.idleMs ?? (Number(process.env.HARNESS_BROWSER_IDLE_MS) || IDLE_MS);
  const maxSessions = options.maxSessions ?? (Number(process.env.HARNESS_BROWSER_MAX_SESSIONS) || MAX_SESSIONS);
  /** @type {Map<string, any>} */
  const sessions = new Map();

  /** @param {string} id @param {Record<string, unknown>} e */
  const emit = (id, e) => {
    const s = sessions.get(id);
    const seq = s ? s.seq++ : repo.get(id).lastSeq + 1;
    repo.appendEvents(id, [{ seq, at: Date.now(), ...e }]);
  };

  /** @param {string} id @param {string} status @param {any} [extra] */
  async function end(id, status, extra = {}) {
    const s = sessions.get(id);
    if (!s || s.ended) return;
    s.ended = true;
    clearTimeout(s.idle);
    clearTimeout(s.deadline);
    const { url, ...rest } = extra;
    emit(id, { type: "end", status, code: extra.code, ...(url ? { url } : {}) });
    repo.setStatus(id, status, { ...rest, result: { extracts: s.extracts, files: s.files } });
    sessions.delete(id);
    await s.lease?.release();
  }

  /** @param {string} id */
  function touch(id) {
    const s = sessions.get(id);
    clearTimeout(s.idle);
    s.idle = setTimeout(() => end(id, "failed", { code: "idle_timeout", error: `no step for ${idleMs} ms` }), idleMs);
    s.idle.unref?.();
  }

  /** Ends a session on a refusal or on a page that needs a person. @param {string} id @param {any} e */
  function stop(id, e) {
    const s = sessions.get(id);
    if (e && e.file) s?.files.push(String(e.file));
    const why = { code: (e && e.code) || "failed", error: String((e && e.message) || e).slice(0, 500), url: e && e.url };
    return end(id, e && e.requiresInput ? "requires_input" : "failed", why);
  }

  /** @param {any} job */
  async function begin(job) {
    const r = repo.setStatus(job.id, "running");
    if (!r.ok) return r;
    const s = { seq: job.lastSeq + 1, extracts: {}, files: [], busy: true, ended: false, lease: null, session: null, idle: null, deadline: null };
    sessions.set(job.id, s);
    s.deadline = setTimeout(() => end(job.id, "failed", { code: "timeout", error: `job exceeded ${job.timeoutMs} ms` }), job.timeoutMs);
    s.deadline.unref?.();
    emit(job.id, { type: "started", mode: "interactive", startUrl: job.startUrl });
    try {
      s.lease = await pool.newContext();
      s.session = await open({ context: s.lease.context, allowDomains: job.spec.allowDomains, dir: path.join(jobsDir, job.id), policy: options.policy });
      await s.session.run({ op: "goto", url: job.startUrl });
      return { ok: true };
    } catch (error) {
      const e = /** @type {any} */ (error);
      await stop(job.id, e);
      return { ok: false, code: (e && e.code) || "failed", message: String((e && e.message) || e) };
    } finally {
      s.busy = false;
    }
  }

  return {
    /**
     * Runs one step of an interactive job, opening the session on the first one.
     * @param {string} id @param {unknown} step
     * @returns {Promise<{ ok: true, data: Record<string, unknown>, url: string } | { ok: false, code: string, message?: string, errors?: any[], status?: string }>}
     */
    async step(id, step) {
      const job = repo.get(id);
      if (!job) return { ok: false, code: "not_found" };
      if (job.mode !== "interactive") return { ok: false, code: "not_interactive", message: "script jobs run on their own" };
      const errors = validateStep(step, { allowDomains: job.spec.allowDomains });
      if (errors.length) return { ok: false, code: "invalid_step", errors };
      let s = sessions.get(id);
      if (!s) {
        if (job.status !== "queued") return { ok: false, code: "not_open", status: job.status, message: `job is ${job.status}` };
        // Each open session holds a browser context: cap them so one agent cannot exhaust the host.
        if (sessions.size >= maxSessions) return { ok: false, code: "capacity", message: `${maxSessions} interactive sessions are already open; finish one first` };
        const opened = await begin(job);
        if (!opened.ok) return { ok: false, code: opened.code, message: opened.message, status: repo.get(id).status };
        s = sessions.get(id);
      }
      if (s.busy) return { ok: false, code: "busy", message: "one step at a time per job" };
      s.busy = true;
      const st = /** @type {any} */ (step);
      const t0 = Date.now();
      try {
        const data = await s.session.run(st);
        if (st.submits) repo.setProgress(id, { submitted: true });
        if (data.name !== undefined) s.extracts[String(data.name)] = data.value;
        if (data.file) s.files.push(String(data.file));
        const snapshot = typeof data.snapshot === "string" ? data.snapshot.slice(0, MAX_EVENT_TEXT) : undefined;
        emit(id, { type: "step", step: redactStep(st), url: safeAddress(s.session.url()), ms: Date.now() - t0, ...(snapshot ? { snapshot } : {}), ...(data.file ? { file: data.file } : {}) });
        return { ok: true, data, url: s.session.url() };
      } catch (error) {
        const e = /** @type {any} */ (error);
        const code = (e && e.code) || "step_failed";
        const message = String((e && e.message) || e).slice(0, 500);
        emit(id, { type: "step_error", step: redactStep(st), code, message, ...(e && e.url ? { url: e.url } : {}) });
        if ((e && e.requiresInput) || ENDING_CODES.includes(code)) await stop(id, e);
        return { ok: false, code, message, status: repo.get(id).status };
      } finally {
        if (sessions.has(id)) { s.busy = false; touch(id); }
      }
    },
    /** @param {string} id */
    async finish(id) {
      const s = sessions.get(id);
      if (!s) return { ok: false, code: "not_open" };
      if (s.busy) return { ok: false, code: "busy", message: "one step at a time per job" };
      s.busy = true;
      try {
        await s.session.check?.();
      } catch (error) {
        const e = /** @type {any} */ (error);
        await stop(id, e);
        return { ok: false, code: (e && e.code) || "failed", message: String((e && e.message) || e), status: repo.get(id).status };
      }
      await end(id, "succeeded");
      return { ok: true };
    },
    /** @param {string} id @returns {Promise<boolean>} true when an open session was cancelled */
    async cancel(id) {
      if (!sessions.has(id)) return false;
      await end(id, "cancelled", { code: "cancelled" });
      return true;
    },
    /** @param {string} id */
    interrupt(id) { return end(id, "interrupted", { code: "host_restart" }); },
    activeIds: () => [...sessions.keys()],
    async closeAll() { await Promise.all([...sessions.keys()].map((id) => end(id, "interrupted", { code: "host_restart" }))); },
  };
}

module.exports = { createInteractiveSessions, IDLE_MS };
