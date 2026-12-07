// EP-38.10: Overture adapter against a recorded file (the CLI is replaced by a fake that writes it).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { createOvertureProvider, findOvertureCli } = require("../ui/server/services/business/providers/overture.provider");
const { validatePlaceRecord, providerPortGaps } = require("../ui/server/services/business/scan-contracts");
const { classifyOverture } = require("../ui/server/services/business/categories");

const area = { lat: -29.934, lon: -51.0776, radiusM: 1500 };
const place = (id, { lat = area.lat, lon = area.lon, confidence = 0.9, basic = "restaurant", top = "food_and_drink", ...extra } = {}) => ({
  type: "Feature", id, geometry: { type: "Point", coordinates: [lon, lat] },
  properties: { names: { primary: `Lugar ${id}` }, confidence, basic_category: basic, taxonomy: { hierarchy: [top, basic] }, sources: [{ license: "CDLA-Permissive-2.0" }], ...extra },
});
const features = [
  place("a", { confidence: 0.6, phones: ["+555134691075"], websites: ["http://a.example"], addresses: [{ freeform: "Av. Flores da Cunha, 10", locality: "Cachoeirinha" }] }),
  place("b", { confidence: 0.99 }),
  place("doubtful", { confidence: 0.2 }),
  place("far", { lat: area.lat + 0.05 }),
  place("church", { basic: "christian_place_of_worship", top: "cultural_and_historic" }),
];
const writing = (list, seen = []) => async (_cli, args) => {
  seen.push(args);
  fs.writeFileSync(args[args.indexOf("-o") + 1], JSON.stringify({ type: "FeatureCollection", features: list }));
};

test("38.10 CP-01: only trusted businesses inside the circle, best first, as valid records", async () => {
  const seen = [];
  const p = createOvertureProvider({ cli: "overturemaps", run: writing(features, seen), now: () => 42 });
  assert.deepEqual(providerPortGaps(p), []);
  const out = await p.search(area, "all");
  assert.deepEqual(out.records.map((r) => r.externalId), ["b", "a"]);
  const a = validatePlaceRecord(out.records[1]).value;
  assert.equal(a.address, "Av. Flores da Cunha, 10 - Cachoeirinha");
  assert.equal(a.phone, "+555134691075");
  assert.equal(a.category, "food");
  assert.equal(a.provenance.license, "CDLA-Permissive-2.0");
  assert.match(seen[0].find((x) => x.startsWith("--bbox=")), /^--bbox=-51\.09\d+,-29\.94\d+,-51\.06\d+,-29\.92\d+$/);
});

test("38.10 CP-02: the cap keeps the most trusted and the temp folder is removed", async () => {
  const seen = [];
  const out = await createOvertureProvider({ cli: "x", run: writing(features, seen) }).search(area, "all", { limit: 1 });
  assert.deepEqual(out.records.map((r) => r.externalId), ["b"]);
  assert.equal(fs.existsSync(path.dirname(seen[0].at(-1))), false);
});

test("38.10 CP-03: a failed download is typed and not retried; a missing file is a bad response", async () => {
  const failing = createOvertureProvider({ cli: "x", run: async () => { throw new Error("boom"); } });
  await assert.rejects(failing.search(area, "all"), (e) => e.code === "unavailable" && !e.retryable);
  const silent = createOvertureProvider({ cli: "x", run: async () => {} });
  await assert.rejects(silent.search(area, "all"), (e) => e.code === "bad_response");
});

test("38.10: the taxonomy maps to the same catalog and the CLI is optional", () => {
  const of = (basic, top) => classifyOverture({ basic_category: basic, taxonomy: { hierarchy: [top] } });
  assert.equal(of("dental_clinic", "health_care"), "dentist");
  assert.equal(of("gas_station", "travel_and_transportation"), "car");
  assert.equal(of("personal_or_beauty_service", "lifestyle_services"), "beauty");
  assert.equal(of("fashion_and_apparel_store", "shopping"), "retail");
  assert.equal(of("real_estate_service", "services_and_business"), "services");
  assert.equal(of("", ""), "other");
  assert.equal(findOvertureCli({ HARNESS_OVERTURE_CLI: "Z:/nao/existe" }), null);
});
