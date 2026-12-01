// @ts-check
"use strict";
/**
 * Video render jobs (EP-27.07, ADR-021): one running job per project, the rest wait; cancel and a timeout chosen per
 * job. Separate from the motion export queue. Jobs live in memory; with a `store` (EP-28.09) every change is also
 * written to SQLite, and a restart reconciles: running jobs become `interrupted`, queued ones run again. The runner
 * is injected so the queue rules are tested without ffmpeg.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { createPersistence } = require("./video-queue-store.service");

const DEFAULT_TIMEOUT_MS = 60 * 60 * 1000;
const LEFTOVER_AGE_MS = 24 * 60 * 60 * 1000;
const KEEP_FINISHED = 50;
const LEFTOVER_RE = /\.tmp$/;
const KINDS = ["render", "transcribe", "cuts", "import", "clips", "suggest"]; // checked here: the table no longer restricts the kind (029)

/**
 * @typedef {{ id: string, slug: string, videoId: string, spec: any, timeoutMs: number,
 *   status: "queued" | "running" | "done" | "error" | "cancelled" | "interrupted", step?: string, percent: number, error?: string,
 *   code?: string, result?: any, createdAt: number, finishedAt?: number, resumed?: boolean }} VideoJob
 */

/**
 * Removes half-written files (`*.tmp`) older than maxAge from the given folders. Finished videos are never removed.
 * @param {string[]} dirs @param {number} now @param {number} [maxAge]
 */
function cleanupLeftovers(dirs, now, maxAge = LEFTOVER_AGE_MS) {
  /** @type {string[]} */ const removed = [];
  for (const dir of dirs) {
    let names = [];
    try { names = fs.readdirSync(dir); } catch { continue; }
    for (const name of names.filter((n) => LEFTOVER_RE.test(n))) {
      const file = path.join(dir, name);
      try {
        const stat = fs.lstatSync(file);
        if (stat.isFile() && now - stat.mtimeMs > maxAge) { fs.unlinkSync(file); removed.push(name); }
      } catch { /* raced with another cleanup */ }
    }
  }
  return removed;
}

/**
 * @param {{ run: (job: VideoJob, ctx: { signal: AbortSignal, onProgress: (p: { step: string, percent: number }) => void }) => Promise<any>,
 *   now?: () => number, store?: any, unavailable?: boolean }} deps `store` is the video-jobs repo; `unavailable` refuses new jobs
 */
function createVideoQueue(deps) {
  const now = deps.now || Date.now;
  const db = createPersistence(deps.store || null, now);
  /** @type {Map<string, VideoJob>} */ const jobs = new Map();
  /** @type {Map<string, AbortController>} */ const controllers = new Map();
  /** @type {Map<string, Promise<void>>} */ const runs = new Map();

  function prune() {
    const finished = [...jobs.values()].filter((j) => j.finishedAt);
    while (finished.length > KEEP_FINISHED) {
      const oldest = /** @type {VideoJob} */ (finished.shift());
      jobs.delete(oldest.id);
      runs.delete(oldest.id);
    }
    db.prune();
  }

  /** @param {VideoJob} job @param {Partial<VideoJob>} patch */
  function finish(job, patch) {
    Object.assign(job, patch, { finishedAt: now() });
    controllers.delete(job.id);
    db.forget(job.id);
    db.update(job.id, { status: job.status, step: job.step, percent: job.percent, error: job.error, code: job.code, result: job.result, finishedAt: job.finishedAt });
    prune();
    pump(job.slug);
  }

  /** @param {VideoJob} job */
  async function start(job) {
    const controller = new AbortController();
    controllers.set(job.id, controller);
    job.status = "running";
    db.update(job.id, { status: "running" });
    const timer = setTimeout(() => controller.abort("timeout"), job.timeoutMs);
    timer.unref?.(); // the timeout must never keep the process alive on its own
    try {
      const result = await deps.run(job, { signal: controller.signal, onProgress: ({ step, percent }) => { job.step = step; job.percent = percent; db.progress(job); } });
      if (controller.signal.aborted) throw new Error("aborted"); // a runner that ignored the signal is still cancelled
      finish(job, { status: "done", result, percent: 100 });
    } catch (err) {
      const reason = controller.signal.aborted ? String(controller.signal.reason || "cancelled") : "";
      if (reason === "cancelled") finish(job, { status: "cancelled" });
      else if (reason === "timeout") finish(job, { status: "error", code: "job_timeout", error: "O render passou do tempo limite do job." });
      else {
        const e = /** @type {any} */ (err);
        finish(job, { status: "error", code: typeof e?.code === "string" ? e.code : "render_failed", error: String(e?.message || e).slice(0, 400) });
      }
    } finally {
      clearTimeout(timer);
    }
  }

  /** Starts the oldest queued job of a project when none is running. @param {string} slug */
  function pump(slug) {
    const ofProject = [...jobs.values()].filter((j) => j.slug === slug);
    if (ofProject.some((j) => j.status === "running")) return;
    const next = ofProject.find((j) => j.status === "queued"); // insertion order
    if (next) runs.set(next.id, start(next));
  }

  /** Cancels what was interrupted, so a new job of the same video starts clean. @param {string} slug @param {string} videoId */
  function discardInterrupted(slug, videoId) {
    for (const j of [...jobs.values()]) if (j.slug === slug && j.videoId === videoId && j.status === "interrupted") finish(j, { status: "cancelled" });
  }

  // Reconcile with the rows of the previous process before accepting jobs.
  for (const job of db.reconcile()) {
    if (job.status === "queued") job.resumed = true; // shown by the panel as "resumed after restart" (memory only)
    jobs.set(job.id, job);
  }
  for (const slug of new Set([...jobs.values()].map((j) => j.slug))) pump(slug);

  return {
    /** @param {{ slug: string, videoId: string, spec: any, timeoutMs?: number }} input @returns {VideoJob} */
    enqueue({ slug, videoId, spec, timeoutMs = DEFAULT_TIMEOUT_MS }) {
      if (deps.unavailable) throw Object.assign(new Error("A fila de video esta indisponivel. Veja o log do servidor."), { code: "video_queue_unavailable", status: 503 });
      if (!KINDS.includes(spec?.kind || "render")) throw Object.assign(new Error("Tipo de job de video desconhecido."), { code: "invalid_kind", status: 400 });
      discardInterrupted(slug, videoId);
      /** @type {VideoJob} */
      const job = { id: crypto.randomBytes(6).toString("hex"), slug, videoId, spec, timeoutMs, status: "queued", percent: 0, createdAt: now() };
      jobs.set(job.id, job);
      db.insert(job);
      pump(slug);
      return job;
    },
    /** @param {string} id */
    get: (id) => jobs.get(id) || null,
    /** True while a job of this video waits or runs. @param {string} slug @param {string} videoId */
    busyWith: (slug, videoId) => [...jobs.values()].some((j) => j.slug === slug && j.videoId === videoId && !j.finishedAt && j.status !== "interrupted"),
    /** Cancels a queued or running job; false when it already finished. @param {string} id */
    cancel(id) {
      const job = jobs.get(id);
      if (!job || job.finishedAt) return false;
      if (job.status === "queued" || job.status === "interrupted") finish(job, { status: "cancelled" });
      else controllers.get(id)?.abort("cancelled");
      return true;
    },
    /** Puts an interrupted job back in the queue with the same request; false when it is not interrupted. @param {string} id */
    retry(id) {
      const job = jobs.get(id);
      if (!job || job.status !== "interrupted") return false;
      job.status = "queued"; job.percent = 0;
      delete job.step; delete job.error; delete job.code; delete job.finishedAt;
      db.update(id, { status: "queued", step: undefined, percent: 0, error: undefined, code: undefined, finishedAt: undefined });
      pump(job.slug);
      return true;
    },
    /** Most recent job of a video: memory first, then the store. @param {string} slug @param {string} videoId @returns {VideoJob | null} */
    lastFor(slug, videoId) {
      const mine = [...jobs.values()].filter((j) => j.slug === slug && j.videoId === videoId);
      return mine.at(-1) || db.lastFor(slug, videoId);
    },
    /** Resolves when the job's run settles (tests). @param {string} id */
    settled: (id) => runs.get(id) || Promise.resolve(),
  };
}

module.exports = { createVideoQueue, cleanupLeftovers, DEFAULT_TIMEOUT_MS, LEFTOVER_AGE_MS };
