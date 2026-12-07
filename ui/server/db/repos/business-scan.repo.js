// @ts-check
// Location engine repository (EP-38.03, migration 031). Receives the connection by injection; never requires node:sqlite.
// Status changes go through setStatus, which enforces scan-state transitions in one transaction.
const crypto = require("crypto");
const { createRepoBase } = require("../repo-base");
const { canMove, FINAL } = require("../../services/business/scan-state");
const { distanceM, bboxOf } = require("../../services/business/geo");
const { normalizeName, normalizePhone } = require("../../services/business/normalize");

const WS = "default";
const newId = () => crypto.randomBytes(6).toString("hex");

/** @param {import("node:sqlite").DatabaseSync} db */
function createBusinessScanRepo(db) {
  const { prepare, transaction, toJson, fromJson } = createRepoBase(db);

  /** @param {any} r */
  const toScan = (r) => ({
    id: r.id, areaId: r.area_id, segment: r.segment, provider: r.provider, status: r.status, params: fromJson(r.params, {}),
    counts: fromJson(r.counts, {}), costUsd: Number(r.cost_usd), requests: Number(r.requests), code: r.code ?? null, error: r.error ?? null,
    createdAt: Number(r.created_at), startedAt: r.started_at ?? null, finishedAt: r.finished_at ?? null,
    area: { lat: r.lat, lon: r.lon, radiusM: r.radius_m, name: r.area_name },
  });
  const SCAN_SELECT = `SELECT s.*, a.lat, a.lon, a.radius_m, a.name AS area_name FROM business_scans s JOIN business_areas a ON a.id = s.area_id`;

  /** @param {any} r */
  const toEst = (r) => ({
    id: r.id, name: r.name, address: r.address ?? null, category: r.category ?? null, phone: r.phone ?? null, website: r.website ?? null,
    lat: r.lat, lon: r.lon, mergedInto: r.merged_into ?? null, createdAt: r.created_at, updatedAt: r.updated_at,
  });

  /** @param {string} id */
  function getScan(id) {
    const row = prepare(`${SCAN_SELECT} WHERE s.id = ? AND s.workspace_id = ?`).get(id, WS);
    return row ? toScan(row) : null;
  }

  return {
    /** @param {{ area: { name: string, lat: number, lon: number, radiusM: number }, segment: string, provider: string, params: any, now?: number }} i */
    createScan({ area, segment, provider, params, now = Date.now() }) {
      const areaId = newId();
      const id = newId();
      transaction(() => {
        prepare("INSERT INTO business_areas (id, workspace_id, name, lat, lon, radius_m, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
          .run(areaId, WS, area.name, area.lat, area.lon, area.radiusM, now);
        prepare(`INSERT INTO business_scans (id, workspace_id, area_id, segment, provider, status, params, created_at) VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`)
          .run(id, WS, areaId, segment, provider, String(toJson(params)), now);
      });
      return id;
    },
    getScan,
    /** @param {number} [limit] */
    listScans(limit = 50) {
      return prepare(`${SCAN_SELECT} WHERE s.workspace_id = ? ORDER BY s.created_at DESC LIMIT ?`).all(WS, limit).map(toScan);
    },
    /** Guarded status change; returns false when the move is not allowed (for example a finished scan). */
    setStatus(/** @type {string} */ id, /** @type {string} */ to, /** @type {{ code?: string, error?: string, now?: number }} */ extra = {}) {
      return transaction(() => {
        const row = /** @type {any} */ (prepare("SELECT status FROM business_scans WHERE id = ?").get(id));
        if (!row || !canMove(row.status, to)) return false;
        const now = extra.now ?? Date.now();
        prepare(`UPDATE business_scans SET status = ?, code = COALESCE(?, code), error = COALESCE(?, error),
          started_at = CASE WHEN ? = 'running' THEN ? ELSE started_at END, finished_at = CASE WHEN ? THEN ? ELSE finished_at END WHERE id = ?`)
          .run(to, extra.code ?? null, extra.error ?? null, to, now, FINAL.has(to) ? 1 : 0, now, id);
        return true;
      });
    },
    setProgress(/** @type {string} */ id, /** @type {{ counts: any, costUsd: number, requests: number }} */ p) {
      prepare("UPDATE business_scans SET counts = ?, cost_usd = ?, requests = ? WHERE id = ?").run(String(toJson(p.counts)), p.costUsd, p.requests, id);
    },
    /** Boot recovery: scans left running or pending by a dead process end as failed/interrupted. */
    recoverInterrupted(now = Date.now()) {
      const r = prepare(`UPDATE business_scans SET status = 'failed', code = 'interrupted', finished_at = ? WHERE status IN ('running','pending')`).run(now);
      return Number(r.changes);
    },
    /**
     * Idempotent by (workspace, provider, externalId): a rerun refreshes the record and never duplicates the place.
     * @param {string} scanId @param {any} rec validated place-record@1
     * @returns {{ recordId: string, establishmentId: string, created: boolean }}
     */
    saveRecord(scanId, rec, now = Date.now()) {
      return transaction(() => {
        const existing = /** @type {any} */ (prepare("SELECT id FROM business_provider_records WHERE workspace_id = ? AND provider = ? AND external_id = ?").get(WS, rec.provider, rec.externalId));
        const recordId = existing ? existing.id : newId();
        const retain = rec.provenance.retainUntil ?? null;
        if (existing) {
          prepare("UPDATE business_provider_records SET scan_id = ?, record = ?, lat = ?, lon = ?, fetched_at = ?, retain_until = ?, expired = 0 WHERE id = ?")
            .run(scanId, String(toJson(rec)), rec.lat, rec.lon, rec.provenance.fetchedAt, retain, recordId);
        } else {
          prepare("INSERT INTO business_provider_records (id, workspace_id, scan_id, provider, external_id, record, lat, lon, fetched_at, retain_until) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
            .run(recordId, WS, scanId, rec.provider, rec.externalId, String(toJson(rec)), rec.lat, rec.lon, rec.provenance.fetchedAt, retain);
        }
        const link = /** @type {any} */ (prepare("SELECT establishment_id FROM business_establishment_sources WHERE record_id = ?").get(recordId));
        if (link) {
          prepare("UPDATE business_establishment_sources SET scan_id = ? WHERE record_id = ?").run(scanId, recordId);
          return { recordId, establishmentId: link.establishment_id, created: false };
        }
        const estId = newId();
        prepare(`INSERT INTO business_establishments (id, workspace_id, name, name_norm, address, category, phone, phone_norm, website, lat, lon, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
          .run(estId, WS, rec.name, normalizeName(rec.name), rec.address, rec.category, rec.phone, normalizePhone(rec.phone), rec.website, rec.lat, rec.lon, now, now);
        prepare("INSERT INTO business_establishment_sources (establishment_id, record_id, scan_id) VALUES (?, ?, ?)").run(estId, recordId, scanId);
        return { recordId, establishmentId: estId, created: true };
      });
    },
    /** Places of one scan (through the source links), merged-away places hidden. @param {string} scanId */
    listByScan(scanId) {
      return prepare(`SELECT DISTINCT e.* FROM business_establishments e JOIN business_establishment_sources s ON s.establishment_id = e.id
        WHERE s.scan_id = ? AND e.workspace_id = ? AND e.merged_into IS NULL ORDER BY e.name`).all(scanId, WS).map(toEst);
    },
    /** Radius query: bounding box on the index, then exact distance. */
    listInRadius(/** @type {{ lat: number, lon: number }} */ center, /** @type {number} */ radiusM) {
      const b = bboxOf(center, radiusM);
      return prepare(`SELECT * FROM business_establishments WHERE workspace_id = ? AND merged_into IS NULL AND lat BETWEEN ? AND ? AND lon BETWEEN ? AND ?`)
        .all(WS, b.south, b.north, b.west, b.east).map(toEst).filter((e) => distanceM(center, e) <= radiusM);
    },
    /** @param {string} id */
    getEstablishment(id) {
      const row = prepare("SELECT * FROM business_establishments WHERE id = ? AND workspace_id = ?").get(id, WS);
      if (!row) return null;
      const sources = prepare(`SELECT r.id, r.provider, r.external_id, r.record, r.fetched_at, r.retain_until, r.expired FROM business_establishment_sources s
        JOIN business_provider_records r ON r.id = s.record_id WHERE s.establishment_id = ? ORDER BY r.fetched_at DESC`).all(id)
        .map((/** @type {any} */ r) => ({ recordId: r.id, provider: r.provider, externalId: r.external_id, fetchedAt: r.fetched_at, retainUntil: r.retain_until, expired: r.expired === 1, record: fromJson(r.record, {}) }));
      return { ...toEst(row), sources };
    },
    /** Retention: blanks the stored payload of records past retain_until and keeps a marker. */
    expireRecords(now = Date.now()) {
      const r = prepare(`UPDATE business_provider_records SET record = '{}', expired = 1 WHERE retain_until IS NOT NULL AND retain_until <= ? AND expired = 0`).run(now);
      return Number(r.changes);
    },
    db: { prepare, transaction, toJson, fromJson, newId, WS },
  };
}

module.exports = { createBusinessScanRepo };
