// @ts-check
// Browser job queue and event journal repository (EP-31.01, migration 030). Owner: the engine host.
// Status changes go through setStatus, which enforces browser-job-state transitions inside one transaction.
// Receives the connection by injection; never requires node:sqlite.
const { createRepoBase } = require("../repo-base");
const { checkTransition, onHostRestart, FINAL } = require("../../services/browser/browser-job-state");
const { redactStep } = require("../../services/browser/browser-job-steps");

const KEEP_FINISHED = 500;
const PRIORITY_ORDER = "CASE priority WHEN 'high' THEN 0 WHEN 'normal' THEN 1 ELSE 2 END";

/**
 * @typedef {{ id: string, project: string | null, title: string, requester: { kind: string, id: string, engine: string | null },
 *   mode: string, spec: any, startUrl: string, priority: string, timeoutMs: number, status: string, stepIndex: number,
 *   submitted: boolean, unknownSubmission: boolean, error?: string, code?: string, result?: any, lastSeq: number,
 *   createdAt: number, startedAt?: number, finishedAt?: number }} BrowserJobRow
 */

/** @param {import("node:sqlite").DatabaseSync} db */
function createBrowserJobsRepo(db) {
  const { prepare, transaction, toJson, fromJson } = createRepoBase(db);

  /** @param {any} r @returns {BrowserJobRow} */
  function toJob(r) {
    /** @type {BrowserJobRow} */
    const job = {
      id: String(r.id), project: r.project ?? null, title: String(r.title),
      requester: { kind: r.requester_kind, id: r.requester_id, engine: r.engine ?? null },
      mode: r.mode, spec: fromJson(r.spec, {}), startUrl: r.start_url, priority: r.priority, timeoutMs: Number(r.timeout_ms),
      status: r.status, stepIndex: Number(r.step_index), submitted: r.submitted === 1, unknownSubmission: r.unknown_submission === 1,
      lastSeq: Number(r.last_seq), createdAt: Number(r.created_at),
    };
    if (r.error != null) job.error = r.error;
    if (r.code != null) job.code = r.code;
    if (r.result != null) job.result = fromJson(r.result, undefined);
    if (r.started_at != null) job.startedAt = Number(r.started_at);
    if (r.finished_at != null) job.finishedAt = Number(r.finished_at);
    return job;
  }

  /** @param {string} id */
  const getRow = (id) => prepare("SELECT * FROM browser_jobs WHERE id = ?").get(id);

  return {
    /**
     * Queues a validated browser-job@1 request.
     * @param {{ id: string, job: import("../../services/browser/browser-job-schema").BrowserJob, now?: number }} input
     */
    insert({ id, job, now = Date.now() }) {
      prepare(`INSERT INTO browser_jobs (id, project, title, requester_kind, requester_id, engine, mode, spec, start_url, priority,
        timeout_ms, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'queued', ?)`).run(
        id, job.project ?? null, job.title, job.requestedBy.kind, job.requestedBy.id, job.requestedBy.engine ?? null, job.mode,
        String(toJson(job)), job.startUrl, job.priority, job.timeoutMs, now,
      );
    },
    /** @param {string} id @returns {BrowserJobRow | null} */
    get(id) {
      const row = getRow(id);
      return row ? toJob(row) : null;
    },
    /**
     * Moves a job to another state, refusing transitions the lifecycle does not allow.
     * @param {string} id @param {string} to
     * @param {{ now?: number, error?: string, code?: string, result?: unknown }} [extra]
     * @returns {{ ok: true, job: BrowserJobRow } | { ok: false, code: string, message: string }}
     */
    setStatus(id, to, extra = {}) {
      return transaction(() => {
        const row = /** @type {any} */ (getRow(id));
        if (!row) return { ok: false, code: "not_found", message: `job ${id} does not exist` };
        const check = checkTransition(row.status, to, { unknownSubmission: row.unknown_submission === 1 });
        if (!check.ok) return check;
        const now = extra.now ?? Date.now();
        const startedAt = to === "running" && row.started_at == null ? now : row.started_at;
        const finishedAt = FINAL.includes(to) ? now : null;
        const unknown = to === "queued" || to === "running" ? 0 : row.unknown_submission;
        prepare(`UPDATE browser_jobs SET status = ?, started_at = ?, finished_at = ?, unknown_submission = ?, error = ?, code = ?,
          result = COALESCE(?, result) WHERE id = ?`).run(to, startedAt ?? null, finishedAt, unknown, extra.error ?? null, extra.code ?? null,
          toJson(extra.result), id);
        return { ok: true, job: toJob(getRow(id)) };
      });
    },
    /** Records progress: the index of the next step, and whether a submitting step has run. @param {string} id @param {{ stepIndex?: number, submitted?: boolean }} p */
    setProgress(id, p) {
      if (p.stepIndex !== undefined) prepare("UPDATE browser_jobs SET step_index = ? WHERE id = ?").run(p.stepIndex, id);
      if (p.submitted) prepare("UPDATE browser_jobs SET submitted = 1 WHERE id = ?").run(id);
    },
    /**
     * Next queued job: high priority first, then oldest. `mode` restricts it (the worker runs script jobs only).
     * @param {{ mode?: string }} [f] @returns {BrowserJobRow | null}
     */
    nextQueued(f = {}) {
      const row = f.mode
        ? prepare(`SELECT * FROM browser_jobs WHERE status = 'queued' AND mode = ? ORDER BY ${PRIORITY_ORDER}, created_at, rowid LIMIT 1`).get(f.mode)
        : prepare(`SELECT * FROM browser_jobs WHERE status = 'queued' ORDER BY ${PRIORITY_ORDER}, created_at, rowid LIMIT 1`).get();
      return row ? toJob(row) : null;
    },
    /** @param {{ status?: string, project?: string, limit?: number }} [f] @returns {BrowserJobRow[]} */
    list(f = {}) {
      const where = [];
      const args = [];
      if (f.status) { where.push("status = ?"); args.push(f.status); }
      if (f.project) { where.push("project = ?"); args.push(f.project); }
      const sql = `SELECT * FROM browser_jobs ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY created_at DESC, rowid DESC LIMIT ?`;
      return prepare(sql).all(...args, Math.min(f.limit ?? 50, 500)).map(toJob);
    },
    /**
     * Boot recovery (RF7): every job left running, waiting or asking for input becomes interrupted; never requeued here.
     * @returns {number} jobs changed
     */
    markInterruptedAtBoot() {
      return transaction(() => {
        const rows = prepare("SELECT id, status, submitted FROM browser_jobs WHERE status IN ('running', 'waiting_approval', 'requires_input')").all();
        for (const r of rows) {
          const next = onHostRestart({ status: String(r.status), submitted: r.submitted === 1 });
          if (next) prepare("UPDATE browser_jobs SET status = ?, unknown_submission = ? WHERE id = ?").run(next.status, next.unknownSubmission ? 1 : 0, String(r.id));
        }
        return rows.length;
      });
    },
    /**
     * Appends events in seq order; a seq already written is ignored (idempotent by job_id + seq).
     * Step payloads are redacted so a fill value never reaches the journal (RF4).
     * @param {string} jobId @param {{ seq: number, type: string, at?: number, step?: any, [k: string]: unknown }[]} events
     * @returns {number} rows written
     */
    appendEvents(jobId, events) {
      return transaction(() => {
        let written = 0;
        let last = -1;
        for (const e of events) {
          const payload = e.step ? { ...e, step: redactStep(e.step) } : e;
          written += Number(prepare("INSERT OR IGNORE INTO browser_job_events (job_id, seq, type, at, payload) VALUES (?, ?, ?, ?, ?)")
            .run(jobId, e.seq, e.type, e.at ?? Date.now(), String(toJson(payload))).changes);
          last = Math.max(last, e.seq);
        }
        if (last >= 0) prepare("UPDATE browser_jobs SET last_seq = MAX(last_seq, ?) WHERE id = ?").run(last, jobId);
        return written;
      });
    },
    /** @param {string} jobId @param {number} [fromSeq] @returns {any[]} */
    readEvents(jobId, fromSeq = 0) {
      return prepare("SELECT payload FROM browser_job_events WHERE job_id = ? AND seq >= ? ORDER BY seq").all(jobId, fromSeq)
        .map((r) => fromJson(r.payload, {}));
    },
    /** Keeps the latest finished jobs only; their events go with them. @param {number} [keep] @returns {number} */
    pruneFinished(keep = KEEP_FINISHED) {
      return transaction(() => Number(prepare(`DELETE FROM browser_jobs WHERE status IN ('succeeded', 'failed', 'cancelled', 'expired') AND id NOT IN
        (SELECT id FROM browser_jobs WHERE status IN ('succeeded', 'failed', 'cancelled', 'expired') ORDER BY finished_at DESC, rowid DESC LIMIT ?)`).run(keep).changes));
    },
  };
}

module.exports = { createBrowserJobsRepo, KEEP_FINISHED };
