// @ts-check
// 030: browser automation jobs and their event journal (EP-31.01, ADR-022). Owner: the engine host, which runs the
// browser worker (31.02). The spec column holds the validated browser-job@1 request as JSON. `submitted` is set once
// a step with `submits: true` ran; `unknown_submission` marks a job interrupted after that, which a person must check
// before it runs again. Events are written before anyone is notified, idempotent by job_id + seq (EP-23 pattern).
// Number 029 is taken by the EP-28.05 branch (029-video-jobs-kind-free.js), hence 030.

/** @param {import("node:sqlite").DatabaseSync} db */
function up(db) {
  db.exec(`CREATE TABLE browser_jobs (
    id TEXT PRIMARY KEY,
    project TEXT,
    title TEXT NOT NULL,
    requester_kind TEXT NOT NULL CHECK (requester_kind IN ('agent', 'human', 'routine')),
    requester_id TEXT NOT NULL,
    engine TEXT,
    mode TEXT NOT NULL CHECK (mode IN ('script', 'interactive')),
    spec TEXT NOT NULL,
    start_url TEXT NOT NULL,
    priority TEXT NOT NULL CHECK (priority IN ('low', 'normal', 'high')),
    timeout_ms INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'waiting_approval', 'requires_input', 'succeeded',
      'failed', 'cancelled', 'interrupted', 'expired')),
    step_index INTEGER NOT NULL DEFAULT 0,
    submitted INTEGER NOT NULL DEFAULT 0,
    unknown_submission INTEGER NOT NULL DEFAULT 0,
    error TEXT,
    code TEXT,
    result TEXT,
    last_seq INTEGER NOT NULL DEFAULT -1,
    created_at INTEGER NOT NULL,
    started_at INTEGER,
    finished_at INTEGER
  )`);
  db.exec("CREATE INDEX browser_jobs_status_idx ON browser_jobs (status, priority, created_at)");
  db.exec("CREATE INDEX browser_jobs_project_idx ON browser_jobs (project, created_at)");
  db.exec(`CREATE TABLE browser_job_events (
    job_id TEXT NOT NULL REFERENCES browser_jobs (id) ON DELETE CASCADE,
    seq INTEGER NOT NULL,
    type TEXT NOT NULL,
    at INTEGER NOT NULL,
    payload TEXT NOT NULL,
    PRIMARY KEY (job_id, seq)
  ) WITHOUT ROWID`);
}

module.exports = { up };
