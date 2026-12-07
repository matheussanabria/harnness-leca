// @ts-check
// Duplicate suggestions (EP-38.06). The same external id is already one place (repo.saveRecord); everything else is a
// suggestion with its evidence and never merges silently. A person accepts, rejects or undoes; each decision is
// recorded with who and when. `moved` keeps the links that went to the survivor, so undo restores them exactly.
const { distanceM } = require("./geo");
const { similarity, websiteHost } = require("./normalize");

const NEAR_M = 100;
const FAR_M = 500;

/**
 * Evidence for one pair, or null when it is not worth suggesting.
 * @param {any} a @param {any} b rows with name_norm, phone_norm, website, lat, lon
 */
function evaluatePair(a, b) {
  const distance = Math.round(distanceM(a, b));
  const nameSim = Math.round(similarity(a.name_norm, b.name_norm) * 100) / 100;
  const samePhone = Boolean(a.phone_norm && a.phone_norm === b.phone_norm);
  const ha = websiteHost(a.website);
  const sameSite = Boolean(ha && ha === websiteHost(b.website));
  const hit = (distance <= NEAR_M && nameSim >= 0.8) || (samePhone && (distance <= FAR_M || nameSim >= 0.6)) || (sameSite && nameSim >= 0.6);
  if (!hit) return null;
  const score = Math.min(1, 0.5 * nameSim + (samePhone ? 0.3 : 0) + (sameSite ? 0.2 : 0) + (distance <= NEAR_M ? 0.2 : 0));
  return { score: Math.round(score * 100) / 100, evidence: { distanceM: distance, nameSimilarity: nameSim, samePhone, sameWebsite: sameSite } };
}

/**
 * Compares open places sorted by latitude, so only close neighbours are tested.
 * @param {any} repo business scan repo @param {string[]} [onlyIds] restrict to pairs that include one of these ids
 * @returns {number} suggestions created
 */
function suggestDuplicates(repo, onlyIds, now = Date.now()) {
  const { prepare, newId, WS } = repo.db;
  const rows = /** @type {any[]} */ (prepare("SELECT * FROM business_establishments WHERE workspace_id = ? AND merged_into IS NULL ORDER BY lat").all(WS));
  const only = onlyIds ? new Set(onlyIds) : null;
  const latWindow = FAR_M / 111000;
  let created = 0;
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length && rows[j].lat - rows[i].lat <= latWindow; j++) {
      const [a, b] = rows[i].id < rows[j].id ? [rows[i], rows[j]] : [rows[j], rows[i]];
      if (only && !only.has(a.id) && !only.has(b.id)) continue;
      const found = evaluatePair(a, b);
      if (!found) continue;
      const r = prepare(`INSERT OR IGNORE INTO business_duplicate_suggestions (id, workspace_id, a_id, b_id, score, evidence, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`).run(newId(), WS, a.id, b.id, found.score, JSON.stringify(found.evidence), now);
      created += Number(r.changes);
    }
  }
  return created;
}

/** @param {any} repo @param {string} [status] */
function listSuggestions(repo, status = "pending") {
  const { prepare, fromJson, WS } = repo.db;
  return prepare(`SELECT d.*, a.name AS a_name, a.address AS a_address, b.name AS b_name, b.address AS b_address
    FROM business_duplicate_suggestions d JOIN business_establishments a ON a.id = d.a_id JOIN business_establishments b ON b.id = d.b_id
    WHERE d.workspace_id = ? AND d.status = ? ORDER BY d.score DESC`).all(WS, status).map((/** @type {any} */ r) => ({
    id: r.id, score: r.score, status: r.status, evidence: fromJson(r.evidence, {}), decidedBy: r.decided_by ?? null, decidedAt: r.decided_at ?? null,
    a: { id: r.a_id, name: r.a_name, address: r.a_address }, b: { id: r.b_id, name: r.b_name, address: r.b_address },
  }));
}

/**
 * @param {any} repo @param {string} id @param {"merge" | "reject" | "undo"} decision @param {string} by
 * @returns {{ ok: boolean, code?: string }}
 */
function decide(repo, id, decision, by, now = Date.now()) {
  const { prepare, transaction, WS } = repo.db;
  return transaction(() => {
    const s = /** @type {any} */ (prepare("SELECT * FROM business_duplicate_suggestions WHERE id = ? AND workspace_id = ?").get(id, WS));
    if (!s) return { ok: false, code: "not_found" };
    if (decision === "reject" && s.status === "pending") {
      prepare("UPDATE business_duplicate_suggestions SET status = 'rejected', decided_by = ?, decided_at = ? WHERE id = ?").run(by, now, id);
      return { ok: true };
    }
    if (decision === "merge" && s.status === "pending") {
      const moved = /** @type {any[]} */ (prepare("SELECT record_id, scan_id FROM business_establishment_sources WHERE establishment_id = ?").all(s.b_id));
      prepare("UPDATE business_establishment_sources SET establishment_id = ? WHERE establishment_id = ?").run(s.a_id, s.b_id);
      prepare("UPDATE business_establishments SET merged_into = ?, updated_at = ? WHERE id = ?").run(s.a_id, now, s.b_id);
      prepare("UPDATE business_duplicate_suggestions SET status = 'merged', moved = ?, decided_by = ?, decided_at = ? WHERE id = ?").run(JSON.stringify(moved), by, now, id);
      return { ok: true };
    }
    if (decision === "undo" && (s.status === "merged" || s.status === "rejected")) {
      if (s.status === "merged") {
        for (const m of JSON.parse(s.moved || "[]")) {
          prepare("UPDATE business_establishment_sources SET establishment_id = ? WHERE record_id = ? AND establishment_id = ?").run(s.b_id, m.record_id, s.a_id);
        }
        prepare("UPDATE business_establishments SET merged_into = NULL, updated_at = ? WHERE id = ?").run(now, s.b_id);
      }
      prepare("UPDATE business_duplicate_suggestions SET status = 'pending', moved = NULL, decided_by = ?, decided_at = ? WHERE id = ?").run(by, now, id);
      return { ok: true };
    }
    return { ok: false, code: "invalid_state" };
  });
}

module.exports = { evaluatePair, suggestDuplicates, listSuggestions, decide };
