// @ts-check
// 031: Harness Business location engine (EP-38.03, ADR-028). Self-hosted: one workspace, but every row carries
// workspace_id. provider_record keeps what the source returned (JSON) with its retention date; establishment is the
// reconciled place; establishment_source links the two, so a merge is reversible by moving links back.

/** @param {import("node:sqlite").DatabaseSync} db */
function up(db) {
  db.exec(`CREATE TABLE business_areas (
    id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, name TEXT NOT NULL,
    lat REAL NOT NULL, lon REAL NOT NULL, radius_m INTEGER NOT NULL, created_at INTEGER NOT NULL
  )`);
  db.exec(`CREATE TABLE business_scans (
    id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, area_id TEXT NOT NULL REFERENCES business_areas (id),
    segment TEXT NOT NULL, provider TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending','running','completed','partially_completed','failed','cancelled')),
    params TEXT NOT NULL, counts TEXT NOT NULL DEFAULT '{}', cost_usd REAL NOT NULL DEFAULT 0, requests INTEGER NOT NULL DEFAULT 0,
    code TEXT, error TEXT, created_at INTEGER NOT NULL, started_at INTEGER, finished_at INTEGER
  )`);
  db.exec("CREATE INDEX business_scans_ws_idx ON business_scans (workspace_id, created_at)");
  db.exec(`CREATE TABLE business_provider_records (
    id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, scan_id TEXT NOT NULL, provider TEXT NOT NULL, external_id TEXT NOT NULL,
    record TEXT NOT NULL, lat REAL NOT NULL, lon REAL NOT NULL, fetched_at INTEGER NOT NULL, retain_until INTEGER,
    expired INTEGER NOT NULL DEFAULT 0, UNIQUE (workspace_id, provider, external_id)
  )`);
  db.exec("CREATE INDEX business_records_geo_idx ON business_provider_records (workspace_id, lat, lon)");
  db.exec(`CREATE TABLE business_establishments (
    id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, name TEXT NOT NULL, name_norm TEXT NOT NULL, address TEXT, category TEXT,
    phone TEXT, phone_norm TEXT, website TEXT, lat REAL NOT NULL, lon REAL NOT NULL, merged_into TEXT,
    created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
  )`);
  db.exec("CREATE INDEX business_est_geo_idx ON business_establishments (workspace_id, lat, lon)");
  db.exec(`CREATE TABLE business_establishment_sources (
    establishment_id TEXT NOT NULL REFERENCES business_establishments (id), record_id TEXT NOT NULL REFERENCES business_provider_records (id),
    scan_id TEXT NOT NULL, PRIMARY KEY (establishment_id, record_id)
  ) WITHOUT ROWID`);
  db.exec(`CREATE TABLE business_duplicate_suggestions (
    id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, a_id TEXT NOT NULL, b_id TEXT NOT NULL, score REAL NOT NULL, evidence TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending','merged','rejected')), moved TEXT, decided_by TEXT, decided_at INTEGER,
    created_at INTEGER NOT NULL, UNIQUE (workspace_id, a_id, b_id)
  )`);
}

module.exports = { up };
