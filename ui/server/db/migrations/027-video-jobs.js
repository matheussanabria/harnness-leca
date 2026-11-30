// @ts-check
// 027: persistent video job queue (EP-28.09). One row per queued, running, interrupted or finished job of the video
// panel. The spec (absolute work folder and request) and the result are JSON text. Status `interrupted` marks a job
// that was running when the server stopped; it never restarts on its own.

/** @param {import("node:sqlite").DatabaseSync} db */
function up(db) {
  db.exec(`CREATE TABLE video_jobs (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL,
    video_id TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('render', 'transcribe', 'cuts')),
    spec TEXT NOT NULL,
    timeout_ms INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'done', 'error', 'cancelled', 'interrupted')),
    step TEXT,
    percent INTEGER NOT NULL DEFAULT 0,
    error TEXT,
    code TEXT,
    result TEXT,
    created_at INTEGER NOT NULL,
    finished_at INTEGER
  )`);
  db.exec("CREATE INDEX video_jobs_status_idx ON video_jobs (status)");
  db.exec("CREATE INDEX video_jobs_video_idx ON video_jobs (slug, video_id, created_at)");
}

module.exports = { up };
