// @ts-check
// Overture Maps places (EP-38.10): open data (CDLA-Permissive-2.0, Apache-2.0 for Foursquare rows), far richer than
// OpenStreetMap for small Brazilian businesses. There is no API: the official `overturemaps` CLI (a Python tool the
// person installs in ~/.harness/overture, or points to with HARNESS_OVERTURE_CLI) downloads the bounding box to a temp
// file, which is cut to the radius here. Without the CLI this provider is not registered and Overpass is used.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFile } = require("child_process");
const { ProviderError } = require("../scan-contracts");
const { distanceM, bboxOf } = require("../geo");
const { classifyOverture, isOvertureBusiness } = require("../categories");

/** Below this the source itself doubts the place exists. */
const MIN_CONFIDENCE = 0.5;

/** Path of the CLI: HARNESS_OVERTURE_CLI, else the venv in the home folder; null when absent.
 * @param {Record<string, string | undefined>} [env] */
function findOvertureCli(env = process.env, home = os.homedir()) {
  const bin = process.platform === "win32" ? ["Scripts", "overturemaps.exe"] : ["bin", "overturemaps"];
  const candidate = env.HARNESS_OVERTURE_CLI || path.join(home, ".harness", "overture", ...bin);
  return fs.existsSync(candidate) ? candidate : null;
}

/** @param {string} cli @param {string[]} args @param {number} timeoutMs @returns {Promise<void>} */
const runCli = (cli, args, timeoutMs) => new Promise((resolve, reject) => {
  execFile(cli, args, { timeout: timeoutMs, windowsHide: true }, (error) => (error ? reject(error) : resolve()));
});

/** @param {any} f GeoJSON feature @param {number} fetchedAt */
function toRecord(f, fetchedAt) {
  const p = f.properties || {};
  const [lon, lat] = f.geometry?.coordinates || [];
  const addr = p.addresses?.[0];
  const licenses = [...new Set((p.sources || []).map((/** @type {any} */ s) => s.license).filter(Boolean))];
  return {
    provider: "overture", externalId: String(f.id || ""), name: p.names?.primary || "", lat, lon,
    address: [addr?.freeform, addr?.locality].filter(Boolean).join(" - ") || null,
    category: classifyOverture(p), phone: p.phones?.[0] || null, website: p.websites?.[0] || null,
    provenance: { source: "overture-maps", fetchedAt, method: "overture-bbox", license: licenses.join(" + ") || "CDLA-Permissive-2.0", attribution: "Overture Maps Foundation", retainUntil: null },
  };
}

/**
 * Businesses inside the circle, most trusted first, so a cap keeps the best ones.
 * @param {any} geojson @param {{ lat: number, lon: number, radiusM: number }} area @param {number} fetchedAt @param {number} limit
 */
function recordsFrom(geojson, area, fetchedAt, limit) {
  if (!geojson || !Array.isArray(geojson.features)) throw new ProviderError("bad_response", "Arquivo do Overture sem features.", false);
  return geojson.features
    .filter((/** @type {any} */ f) => (f.properties?.confidence ?? 0) >= MIN_CONFIDENCE && isOvertureBusiness(f.properties))
    .filter((/** @type {any} */ f) => {
      const [lon, lat] = f.geometry?.coordinates || [];
      return distanceM(area, { lat, lon }) <= area.radiusM;
    })
    .sort((/** @type {any} */ a, /** @type {any} */ b) => b.properties.confidence - a.properties.confidence)
    .slice(0, Math.max(1, Math.floor(limit)))
    .map((/** @type {any} */ f) => toRecord(f, fetchedAt));
}

/** @param {{ cli: string, run?: typeof runCli, now?: () => number, timeoutMs?: number }} opts */
function createOvertureProvider({ cli, run = runCli, now = Date.now, timeoutMs = 180000 }) {
  return {
    id: "overture",
    label: "Overture Maps",
    license: { name: "CDLA-Permissive-2.0", attribution: "Overture Maps Foundation", url: "https://docs.overturemaps.org/attribution" },
    /** Free: one download, no cost. */
    estimate() {
      return { requests: 1, costUsd: 0 };
    },
    /** @param {{ lat: number, lon: number, radiusM: number }} area @param {unknown} _unused @param {{ limit?: number }} [o] */
    async search(area, _unused, o = {}) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness-overture-"));
      const file = path.join(dir, "places.geojson");
      const b = bboxOf(area, area.radiusM);
      try {
        try {
          await run(cli, ["download", `--bbox=${b.west},${b.south},${b.east},${b.north}`, "-f", "geojson", "--type=place", "-o", file], timeoutMs);
        } catch (error) {
          const timedOut = Boolean(/** @type {any} */ (error)?.killed);
          // Not retried: each attempt is a long download.
          throw new ProviderError(timedOut ? "timeout" : "unavailable", "O download do Overture falhou.", false);
        }
        let geojson;
        try {
          geojson = JSON.parse(fs.readFileSync(file, "utf8"));
        } catch {
          throw new ProviderError("bad_response", "O Overture não gerou um arquivo legível.", false);
        }
        return { records: recordsFrom(geojson, area, now(), o.limit ?? 2000), nextPage: null, requestsUsed: 1, costUsd: 0 };
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    },
  };
}

module.exports = { createOvertureProvider, findOvertureCli, recordsFrom, MIN_CONFIDENCE };
