// @ts-check
"use strict";
/**
 * Persistence side of the video queue (EP-28.09): writes every status change to the store, throttles progress writes,
 * reconciles the rows left by a previous process and builds the queue in unavailable mode when the store cannot open.
 * Without a store every call is a no-op, so the queue behaves as the in-memory one. A write that fails is logged and
 * never breaks the running job.
 */
const fs = require("fs");
const path = require("path");

const PROGRESS_EVERY_MS = 2000;
const LEFTOVER_RE = /\.tmp$/;

/** @typedef {import("./video-queue.service").VideoJob} VideoJob */

/** @param {string} folder */
function dropTmp(folder) {
  let names = [];
  try { names = fs.readdirSync(folder); } catch { return; }
  for (const name of names.filter((n) => LEFTOVER_RE.test(n))) {
    try { fs.unlinkSync(path.join(folder, name)); } catch { /* already gone */ }
  }
}

/** Deletes the half-written files of an interrupted render, or of a batch (one folder per clip). @param {VideoJob} job */
function dropRenderLeftovers(job) {
  const kind = job.spec?.kind || "render";
  if ((kind !== "render" && kind !== "clips") || !job.spec?.dir) return;
  const out = path.join(job.spec.dir, "saida");
  dropTmp(out);
  if (kind !== "clips") return;
  const batch = path.join(out, "recortes");
  let folders = [];
  try { folders = fs.readdirSync(batch); } catch { return; }
  for (const folder of folders) dropTmp(path.join(batch, folder));
}

/** @param {any} store repo of video jobs, or null @param {() => number} now */
function createPersistence(store, now) {
  /** @type {Map<string, { step?: string, at: number }>} */ const lastProgress = new Map();
  /** @param {() => void} fn */
  const safe = (fn) => { try { fn(); } catch (err) { console.error("[video] falha ao gravar a fila:", /** @type {any} */ (err)?.message || err); } };

  if (!store) {
    const none = () => {};
    return {
      insert: none, update: none, progress: none, forget: none, prune: none,
      lastFor: () => /** @type {VideoJob | null} */ (null), reconcile: () => /** @type {VideoJob[]} */ ([]),
    };
  }
  return {
    /** @param {VideoJob} job */
    insert: (job) => safe(() => store.insert(job)),
    /** @param {string} id @param {Partial<VideoJob>} patch */
    update: (id, patch) => safe(() => store.update(id, patch)),
    /** Step change, or at most one write every 2 s. @param {VideoJob} job */
    progress(job) {
      const at = now();
      const prev = lastProgress.get(job.id);
      if (prev && prev.step === job.step && at - prev.at < PROGRESS_EVERY_MS) return;
      lastProgress.set(job.id, { step: job.step, at });
      safe(() => store.update(job.id, { step: job.step, percent: job.percent }));
    },
    /** @param {string} id */
    forget: (id) => { lastProgress.delete(id); },
    prune: () => safe(() => store.pruneFinished()),
    /** @param {string} slug @param {string} videoId @returns {VideoJob | null} */
    lastFor(slug, videoId) {
      try { return store.lastForVideo(slug, videoId); } catch { return null; }
    },
    /**
     * Running rows become interrupted, interrupted renders lose their partial files, and the rows that wait or can be
     * retried come back in the order they were created.
     * @returns {VideoJob[]}
     */
    reconcile() {
      /** @type {VideoJob[]} */ let rows = [];
      safe(() => { rows = store.listOpen(); });
      for (const job of rows) {
        if (job.status === "running") {
          job.status = "interrupted";
          safe(() => store.update(job.id, { status: "interrupted" }));
        }
        if (job.status === "interrupted") dropRenderLeftovers(job);
      }
      return rows;
    },
  };
}

/**
 * Builds the queue with a store made by `makeStore`. When the store cannot open or migrate, logs one line and builds
 * the queue in unavailable mode: it refuses new jobs with 503.
 * @param {(deps: any) => any} createQueue @param {any} deps @param {() => any} makeStore @param {(line: string) => void} [log]
 */
function openVideoQueue(createQueue, deps, makeStore, log = console.error) {
  let store;
  try {
    store = makeStore();
  } catch (err) {
    log(`[video] fila de video indisponivel: ${/** @type {any} */ (err)?.message || err}`);
    return createQueue({ ...deps, unavailable: true });
  }
  return createQueue({ ...deps, store });
}

const QUEUE_METHODS = ["enqueue", "get", "busyWith", "cancel", "retry", "lastFor", "settled"];

/**
 * The queue is opened on the first use or on `start()` (server boot), never when the module loads: importing the
 * controller must not open the database, and a restart must still pick up the jobs left behind.
 * @param {(deps: any) => any} createQueue @param {any} deps @param {() => any} makeStore @param {(line: string) => void} [log]
 */
function createLazyVideoQueue(createQueue, deps, makeStore, log) {
  /** @type {any} */ let real = null;
  const start = () => (real ||= openVideoQueue(createQueue, deps, makeStore, log));
  /** @type {Record<string, any>} */ const facade = { start };
  for (const name of QUEUE_METHODS) facade[name] = (/** @type {any[]} */ ...args) => start()[name](...args);
  return facade;
}

module.exports = { createPersistence, openVideoQueue, createLazyVideoQueue, dropRenderLeftovers, PROGRESS_EVERY_MS };
