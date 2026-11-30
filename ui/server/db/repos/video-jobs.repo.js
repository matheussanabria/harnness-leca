// @ts-check
// Persistent video job queue repository (EP-28.09, migration 027). Maps the camelCase job objects of the queue to the
// snake_case rows. Receives the connection by injection; never requires node:sqlite.
const { createRepoBase } = require("../repo-base");

const KEEP_FINISHED = 200;
/** Patch key -> column. Only these can change after the insert. @type {Record<string, string>} */
const COLUMNS = {
  status: "status", step: "step", percent: "percent", error: "error", code: "code", result: "result", finishedAt: "finished_at",
};

/** @typedef {import("../../services/video-queue.service").VideoJob} VideoJob */

/** @param {import("node:sqlite").DatabaseSync} db */
function createVideoJobsRepo(db) {
  const { prepare, transaction, toJson, fromJson } = createRepoBase(db);

  /** @param {any} row @returns {VideoJob} */
  function toJob(row) {
    /** @type {VideoJob} */
    const job = {
      id: String(row.id), slug: String(row.slug), videoId: String(row.video_id), spec: fromJson(row.spec, {}), timeoutMs: Number(row.timeout_ms),
      status: row.status, percent: Number(row.percent), createdAt: Number(row.created_at),
    };
    if (row.step != null) job.step = row.step;
    if (row.error != null) job.error = row.error;
    if (row.code != null) job.code = row.code;
    if (row.result != null) job.result = fromJson(row.result, undefined);
    if (row.finished_at != null) job.finishedAt = Number(row.finished_at);
    return job;
  }

  /** @param {string} key @param {any} value */
  const encode = (key, value) => (key === "result" ? toJson(value) : value === undefined ? null : value);

  return {
    /** @param {VideoJob} job */
    insert(job) {
      prepare(`INSERT INTO video_jobs (id, slug, video_id, kind, spec, timeout_ms, status, step, percent, error, code, result, created_at, finished_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        job.id, job.slug, job.videoId, job.spec?.kind || "render", String(toJson(job.spec)), job.timeoutMs, job.status, job.step ?? null,
        job.percent, job.error ?? null, job.code ?? null, toJson(job.result), job.createdAt, job.finishedAt ?? null,
      );
    },
    /** Changes the listed fields; a key set to undefined clears the column. @param {string} id @param {Partial<VideoJob>} patch */
    update(id, patch) {
      const keys = Object.keys(patch).filter((k) => Object.hasOwn(COLUMNS, k));
      if (!keys.length) return;
      const sets = keys.map((k) => `${COLUMNS[k]} = ?`).join(", ");
      prepare(`UPDATE video_jobs SET ${sets} WHERE id = ?`).run(...keys.map((k) => encode(k, /** @type {any} */ (patch)[k])), id);
    },
    /** @param {string} id @returns {VideoJob | null} */
    get(id) {
      const row = prepare("SELECT * FROM video_jobs WHERE id = ?").get(id);
      return row ? toJob(row) : null;
    },
    /** Jobs that still need attention, oldest first. @returns {VideoJob[]} */
    listOpen() {
      return prepare("SELECT * FROM video_jobs WHERE status IN ('queued', 'running', 'interrupted') ORDER BY created_at, rowid").all().map(toJob);
    },
    /** Most recent job of one video. @param {string} slug @param {string} videoId @returns {VideoJob | null} */
    lastForVideo(slug, videoId) {
      const row = prepare("SELECT * FROM video_jobs WHERE slug = ? AND video_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1").get(slug, videoId);
      return row ? toJob(row) : null;
    },
    /** Keeps the latest finished rows only. @param {number} [keep] @returns {number} rows deleted */
    pruneFinished(keep = KEEP_FINISHED) {
      return transaction(() => Number(prepare(`DELETE FROM video_jobs WHERE status IN ('done', 'error', 'cancelled') AND id NOT IN
        (SELECT id FROM video_jobs WHERE status IN ('done', 'error', 'cancelled') ORDER BY finished_at DESC, rowid DESC LIMIT ?)`).run(keep).changes));
    },
  };
}

module.exports = { createVideoJobsRepo, KEEP_FINISHED };
