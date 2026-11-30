// @ts-check
// 029: video_jobs no longer restricts `kind` with a CHECK (EP-28.05): the kinds are validated in code where a job is
// created, so a new kind needs no table rebuild. Same rebuild as 028 (SQLite cannot change a CHECK): the old table is
// renamed aside, the new one is created under the final name (owner `web` in owners.js), rows are copied and the old
// table is dropped. Indexes follow the old table, so they are dropped first and created again.

/** @param {import("node:sqlite").DatabaseSync} db */
function up(db) {
  db.exec("DROP INDEX video_jobs_status_idx");
  db.exec("DROP INDEX video_jobs_video_idx");
  db.exec("ALTER TABLE video_jobs RENAME TO video_jobs_old");
  db.exec(`CREATE TABLE video_jobs (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL,
    video_id TEXT NOT NULL,
    kind TEXT NOT NULL,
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
  db.exec(`INSERT INTO video_jobs (id, slug, video_id, kind, spec, timeout_ms, status, step, percent, error, code, result, created_at, finished_at)
    SELECT id, slug, video_id, kind, spec, timeout_ms, status, step, percent, error, code, result, created_at, finished_at FROM video_jobs_old`);
  db.exec("DROP TABLE video_jobs_old");
  db.exec("CREATE INDEX video_jobs_status_idx ON video_jobs (status)");
  db.exec("CREATE INDEX video_jobs_video_idx ON video_jobs (slug, video_id, created_at)");
}

module.exports = { up };
