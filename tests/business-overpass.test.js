// EP-38.05: Overpass adapter against recorded responses (no real call).
const test = require("node:test");
const assert = require("node:assert/strict");
const { createOverpassProvider, buildQuery } = require("../ui/server/services/business/providers/overpass.provider");
const { validatePlaceRecord, providerPortGaps } = require("../ui/server/services/business/scan-contracts");

const area = { lat: -23.5, lon: -46.6, radiusM: 1500 };
const body = { elements: [
  { type: "node", id: 1, lat: -23.5, lon: -46.6, tags: { name: "Clínica Sorriso", amenity: "dentist", phone: "+55 11 3333-4444", "addr:street": "Rua A", "addr:housenumber": "10" } },
  { type: "way", id: 2, center: { lat: -23.501, lon: -46.601 }, tags: { name: "Dentista Sem Contato", healthcare: "dentist" } },
  { type: "node", id: 3, lat: -23.5, lon: -46.6, tags: { amenity: "dentist" } },
] };
const ok = (json) => async () => ({ ok: true, status: 200, json: async () => json });

test("38.05: the adapter fulfils the port", () => {
  assert.deepEqual(providerPortGaps(createOverpassProvider()), []);
  assert.deepEqual(createOverpassProvider().estimate(), { requests: 1, costUsd: 0 });
});

test("38.05 CP-01: a recorded response becomes valid records with provenance; nodes and ways both work", async () => {
  const p = createOverpassProvider({ fetchImpl: ok(body), now: () => 42 });
  const out = await p.search(area);
  const valid = out.records.map(validatePlaceRecord).filter((r) => r.ok);
  assert.equal(valid.length, 2, "the unnamed element is dropped by validation");
  assert.equal(valid[0].value.address, "Rua A, 10");
  assert.equal(valid[1].value.lat, -23.501);
  assert.equal(valid[0].value.provenance.fetchedAt, 42);
  assert.equal(valid[0].value.provenance.license, "ODbL-1.0");
});

test("38.05 CP-02: rate limit and outages are typed and retryable, a bad body is not", async () => {
  const status = (s) => async () => ({ ok: false, status: s, json: async () => ({}) });
  await assert.rejects(createOverpassProvider({ fetchImpl: status(429) }).search(area), (e) => e.code === "rate_limited" && e.retryable);
  await assert.rejects(createOverpassProvider({ fetchImpl: status(504) }).search(area), (e) => e.code === "unavailable" && e.retryable);
  await assert.rejects(createOverpassProvider({ fetchImpl: ok({ nope: 1 }) }).search(area), (e) => e.code === "bad_response" && !e.retryable);
});

test("38.05 CP-03: the query takes every named business in the area, with no category filter and nothing personal", () => {
  const q = buildQuery(area, 50);
  assert.match(q, /around:1500,-23.5,-46.6/);
  for (const key of ["shop", "amenity", "office", "craft", "healthcare"]) assert.ok(q.includes('["' + key + '"]'), key);
  assert.ok(q.includes('["name"]'));
  assert.doesNotMatch(q, /"dentist"/, "no segment in the query");
  assert.match(q, /out center tags 50/);
});

test("38.05 CP-04: each record is classified afterwards from its tags", async () => {
  const out = await createOverpassProvider({ fetchImpl: ok(body) }).search(area);
  assert.deepEqual(out.records.map((r) => r.category), ["dentist", "dentist", "dentist"]);
});

test("38.05: an overloaded server or an HTML error page moves on to the next server", async () => {
  const seen = [];
  const fetchImpl = async (url) => {
    seen.push(url);
    if (url === "a") return { ok: false, status: 502, json: async () => ({}) };
    if (url === "b") return { ok: true, status: 200, headers: { get: () => "text/html" }, json: async () => { throw new Error("html"); } };
    return { ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => body };
  };
  const out = await createOverpassProvider({ fetchImpl, endpoints: ["a", "b", "c"] }).search(area);
  assert.deepEqual(seen, ["a", "b", "c"]);
  assert.equal(out.records.length, 3);
  await assert.rejects(createOverpassProvider({ fetchImpl: async () => ({ ok: false, status: 502 }), endpoints: ["a", "b"] }).search(area), (e) => e.code === "unavailable" && e.retryable);
});
