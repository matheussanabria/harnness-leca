// @ts-check
"use strict";
/**
 * Video render jobs (EP-27.07, ADR-021): one running job per project, the rest wait; cancel and a timeout chosen per
 * job. Separate from the motion export queue. Jobs live in memory. The runner is injected so the queue rules are
 * tested without ffmpeg.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DEFAULT_TIMEOUT_MS = 60 * 60 * 1000;
const LEFTOVER_AGE_MS = 24 * 60 * 60 * 1000;
const KEEP_FINISHED = 50;
const LEFTOVER_RE = /\.tmp$/;

/**
 * @typedef {{ id: string, slug: string, videoId: string, spec: any, timeoutMs: number,
 *   status: "queued" | "running" | "done" | "error" | "cancelled", step?: string, percent: number, error?: string,
 *   code?: string, result?: any, createdAt: number, finishedAt?: number }} VideoJob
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
 *   now?: () => number }} deps
 */
function createVideoQueue(deps) {
  const now = deps.now || Date.now;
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
  }

  /** @param {VideoJob} job @param {Partial<VideoJob>} patch */
  function finish(job, patch) {
    Object.assign(job, patch, { finishedAt: now() });
    controllers.delete(job.id);
    prune();
    pump(job.slug);
  }

  /** @param {VideoJob} job */
  async function start(job) {
    const controller = new AbortController();
    controllers.set(job.id, controller);
    job.status = "running";
    const timer = setTimeout(() => controller.abort("timeout"), job.timeoutMs);
    timer.unref?.(); // the timeout must never keep the process alive on its own
    try {
      const result = await deps.run(job, { signal: controller.signal, onProgress: ({ step, percent }) => { job.step = step; job.percent = percent; } });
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

  return {
    /** @param {{ slug: string, videoId: string, spec: any, timeoutMs?: number }} input @returns {VideoJob} */
    enqueue({ slug, videoId, spec, timeoutMs = DEFAULT_TIMEOUT_MS }) {
      /** @type {VideoJob} */
      const job = { id: crypto.randomBytes(6).toString("hex"), slug, videoId, spec, timeoutMs, status: "queued", percent: 0, createdAt: now() };
      jobs.set(job.id, job);
      pump(slug);
      return job;
    },
    /** @param {string} id */
    get: (id) => jobs.get(id) || null,
    /** True while a job of this video waits or runs. @param {string} slug @param {string} videoId */
    busyWith: (slug, videoId) => [...jobs.values()].some((j) => j.slug === slug && j.videoId === videoId && !j.finishedAt),
    /** Cancels a queued or running job; false when it already finished. @param {string} id */
    cancel(id) {
      const job = jobs.get(id);
      if (!job || job.finishedAt) return false;
      if (job.status === "queued") finish(job, { status: "cancelled" });
      else controllers.get(id)?.abort("cancelled");
      return true;
    },
    /** Resolves when the job's run settles (tests). @param {string} id */
    settled: (id) => runs.get(id) || Promise.resolve(),
  };
}

module.exports = { createVideoQueue, cleanupLeftovers, DEFAULT_TIMEOUT_MS, LEFTOVER_AGE_MS };
