// @ts-check
// OpenStreetMap through the public Overpass API (EP-38.05): free, no key, quotas per IP. First pilot provider
// (ADR-028, decision of 2026-12-07: free providers only). Data is ODbL: attribution is kept in the provenance and,
// by the pilot rule, stored data never leaves the installation. The request carries no personal data.
const { ProviderError } = require("../scan-contracts");
const { SEGMENTS } = require("../segments");

// Public servers, tried in order: the main one is often overloaded (502, timeouts, HTML error pages), so a retryable failure moves on to the next.
const ENDPOINTS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
const USER_AGENT = "harness-business/1.0 (self-hosted location engine)";

/** @param {{ lat: number, lon: number, radiusM: number }} area @param {string} segment @param {number} limit */
function buildQuery(area, segment, limit) {
  const filters = SEGMENTS[segment].tags.map(([k, v]) => `nwr(around:${Math.round(area.radiusM)},${area.lat},${area.lon})["${k}"="${v}"];`).join("");
  return `[out:json][timeout:25];(${filters});out center tags ${Math.max(1, Math.floor(limit))};`;
}

/** @param {Record<string, string>} tags */
function addressOf(tags) {
  const street = [tags["addr:street"], tags["addr:housenumber"]].filter(Boolean).join(", ");
  const parts = [street, tags["addr:suburb"], tags["addr:city"]].filter(Boolean);
  return parts.length ? parts.join(" - ") : null;
}

/** @param {any} el @param {string} segment @param {number} fetchedAt */
function toRecord(el, segment, fetchedAt) {
  const tags = el.tags || {};
  const lat = el.lat ?? el.center?.lat;
  const lon = el.lon ?? el.center?.lon;
  return {
    provider: "overpass", externalId: `${el.type}/${el.id}`, name: tags.name || "", lat, lon,
    address: addressOf(tags), category: segment, phone: tags.phone || tags["contact:phone"] || null,
    website: tags.website || tags["contact:website"] || null,
    provenance: { source: "openstreetmap-overpass", fetchedAt, method: "overpass-around", license: "ODbL-1.0", attribution: "© OpenStreetMap contributors", retainUntil: null },
  };
}

/** @param {{ fetchImpl?: typeof fetch, endpoint?: string, endpoints?: string[], now?: () => number, timeoutMs?: number }} [opts] */
function createOverpassProvider(opts = {}) {
  const fetchImpl = opts.fetchImpl || fetch;
  const endpoints = opts.endpoints || (opts.endpoint ? [opts.endpoint] : (process.env.HARNESS_OVERPASS_ENDPOINT ? [process.env.HARNESS_OVERPASS_ENDPOINT] : ENDPOINTS));
  const now = opts.now || Date.now;
  const timeoutMs = opts.timeoutMs ?? 20000;
  return {
    id: "overpass",
    label: "OpenStreetMap (Overpass)",
    license: { name: "ODbL-1.0", attribution: "© OpenStreetMap contributors", url: "https://www.openstreetmap.org/copyright" },
    /** Free: one request, no cost. */
    estimate() {
      return { requests: 1, costUsd: 0 };
    },
    /** @param {{ lat: number, lon: number, radiusM: number }} area @param {string} segment @param {{ limit?: number }} [o] */
    async search(area, segment, o = {}) {
      /** @type {any} */
      let last = null;
      for (const endpoint of endpoints) {
        try {
          return await searchOne(endpoint, area, segment, o);
        } catch (error) {
          last = error;
          if (!(error instanceof ProviderError) || !error.retryable) throw error;
        }
      }
      throw last;
    },
  };

  /** @param {string} endpoint @param {{ lat: number, lon: number, radiusM: number }} area @param {string} segment @param {{ limit?: number }} o */
  async function searchOne(endpoint, area, segment, o) {
    {
      let res;
      try {
        res = await fetchImpl(endpoint, {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": USER_AGENT },
          body: `data=${encodeURIComponent(buildQuery(area, segment, o.limit ?? 500))}`,
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        const timeout = /** @type {any} */ (error)?.name === "TimeoutError" || /** @type {any} */ (error)?.name === "AbortError";
        throw new ProviderError(timeout ? "timeout" : "unavailable", "Overpass não respondeu.", true);
      }
      if (res.status === 429) throw new ProviderError("rate_limited", "Overpass limitou as consultas deste IP.", true);
      if (res.status === 504 || res.status >= 500) throw new ProviderError("unavailable", `Overpass respondeu ${res.status}.`, true);
      if (/html|xml/i.test(res.headers?.get?.("content-type") || "")) throw new ProviderError("unavailable", "Overpass devolveu uma página de erro.", true);
      if (!res.ok) throw new ProviderError("bad_response", `Overpass respondeu ${res.status}.`, false);
      /** @type {any} */
      let json;
      try {
        json = await res.json();
      } catch {
        throw new ProviderError("bad_response", "Resposta do Overpass não é JSON.", false);
      }
      if (!json || !Array.isArray(json.elements)) throw new ProviderError("bad_response", "Resposta do Overpass sem elements.", false);
      const fetchedAt = now();
      const records = json.elements.map((/** @type {any} */ el) => toRecord(el, segment, fetchedAt));
      return { records, nextPage: null, requestsUsed: 1, costUsd: 0 };
    }
  }
}

module.exports = { createOverpassProvider, buildQuery };
