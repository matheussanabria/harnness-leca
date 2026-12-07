// @ts-check
// Contracts of the location engine (EP-38.02, ADR-028): scan-job@1, place-record@1 and the provider port.
// Validators are pure; problems are { path, code, message }. A field the source did not give is `null` and listed in
// `missing`; it is never `false` (absence is unknown, not a fact).
const { SEGMENTS } = require("./segments");

const MAX_RADIUS_M = 10000;
const MIN_RADIUS_M = 100;
const DEFAULT_CAPS = { maxResults: 500, maxRequests: 20, maxCostUsd: 0 };
const OPTIONAL_FIELDS = ["address", "category", "phone", "website"];

/** @typedef {{ path: string, code: string, message: string }} Problem */

const isNum = (/** @type {unknown} */ v) => typeof v === "number" && Number.isFinite(v);
const isText = (/** @type {unknown} */ v) => typeof v === "string" && v.trim().length > 0;

/**
 * Validates a scan request (scan-job@1 input).
 * @param {any} input
 * @returns {{ ok: true, value: any } | { ok: false, problems: Problem[] }}
 */
function validateScanRequest(input) {
  /** @type {Problem[]} */
  const problems = [];
  const add = (/** @type {string} */ path, /** @type {string} */ code, /** @type {string} */ message) => problems.push({ path, code, message });
  const src = input && typeof input === "object" ? input : {};
  if (!isNum(src.lat) || src.lat < -90 || src.lat > 90) add("lat", "invalid_lat", "Latitude deve ficar entre -90 e 90.");
  if (!isNum(src.lon) || src.lon < -180 || src.lon > 180) add("lon", "invalid_lon", "Longitude deve ficar entre -180 e 180.");
  if (!isNum(src.radiusM) || src.radiusM < MIN_RADIUS_M || src.radiusM > MAX_RADIUS_M) {
    add("radiusM", "invalid_radius", `O raio deve ficar entre ${MIN_RADIUS_M} e ${MAX_RADIUS_M} metros.`);
  }
  if (!isText(src.segment) || !SEGMENTS[src.segment]) add("segment", "unknown_segment", "Segmento desconhecido.");
  const caps = { ...DEFAULT_CAPS };
  for (const key of Object.keys(DEFAULT_CAPS)) {
    const given = src.caps?.[key];
    if (given === undefined) continue;
    if (!isNum(given) || given < 0) add(`caps.${key}`, "invalid_cap", "Teto deve ser um número maior ou igual a zero.");
    else /** @type {any} */ (caps)[key] = given;
  }
  if (problems.length) return { ok: false, problems };
  return {
    ok: true,
    value: {
      name: isText(src.name) ? String(src.name).trim().slice(0, 120) : "",
      lat: src.lat, lon: src.lon, radiusM: src.radiusM, segment: src.segment,
      provider: isText(src.provider) ? String(src.provider) : "overpass",
      caps, confirmedCostUsd: isNum(src.confirmedCostUsd) ? src.confirmedCostUsd : 0,
    },
  };
}

/**
 * Validates a place-record@1 (what a provider adapter returns for one place).
 * @param {any} rec
 * @returns {{ ok: true, value: any } | { ok: false, problems: Problem[] }}
 */
function validatePlaceRecord(rec) {
  /** @type {Problem[]} */
  const problems = [];
  const add = (/** @type {string} */ path, /** @type {string} */ code, /** @type {string} */ message) => problems.push({ path, code, message });
  const r = rec && typeof rec === "object" ? rec : {};
  if (!isText(r.provider)) add("provider", "required", "provider é obrigatório.");
  if (!isText(r.externalId)) add("externalId", "required", "externalId é obrigatório.");
  if (!isText(r.name)) add("name", "required", "name é obrigatório.");
  if (!isNum(r.lat) || !isNum(r.lon)) add("lat", "invalid_coordinate", "Coordenada inválida.");
  const p = r.provenance;
  if (!p || typeof p !== "object" || !isText(p.source) || !isNum(p.fetchedAt) || !isText(p.method) || !isText(p.license)) {
    add("provenance", "missing_provenance", "Proveniência exige source, fetchedAt, method e license.");
  }
  if (problems.length) return { ok: false, problems };
  const value = { ...r, missing: [] };
  for (const field of OPTIONAL_FIELDS) {
    if (!isText(r[field])) {
      value[field] = null;
      value.missing.push(field);
    }
  }
  value.provenance = { retainUntil: null, attribution: null, ...p };
  return { ok: true, value };
}

/** Error a provider adapter throws; `retryable` tells the runner whether to try again. */
class ProviderError extends Error {
  /** @param {string} code @param {string} message @param {boolean} [retryable] */
  constructor(code, message, retryable = false) {
    super(message);
    this.code = code;
    this.retryable = retryable;
  }
}

/** @param {any} p @returns {string[]} what is missing from a provider port */
function providerPortGaps(p) {
  const gaps = [];
  if (!p || !isText(p.id)) gaps.push("id");
  if (!p || typeof p.search !== "function") gaps.push("search");
  if (!p || typeof p.estimate !== "function") gaps.push("estimate");
  if (!p || !p.license || !isText(p.license.name)) gaps.push("license");
  return gaps;
}

module.exports = { validateScanRequest, validatePlaceRecord, ProviderError, providerPortGaps, MAX_RADIUS_M, DEFAULT_CAPS };
