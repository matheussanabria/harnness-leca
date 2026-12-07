// EP-38.02: scan request, place-record@1 and the provider port.
const test = require("node:test");
const assert = require("node:assert/strict");
const { validateScanRequest, validatePlaceRecord, providerPortGaps } = require("../ui/server/services/business/scan-contracts");
const { createScanRunner } = require("../ui/server/services/business/scan-runner.service");
const { createTestDatabase } = require("../ui/server/db/connection");
const { createBusinessScanRepo } = require("../ui/server/db/repos/business-scan.repo");

const prov = { source: "fake", fetchedAt: 1000, method: "test", license: "CC0" };
const rec = (over = {}) => ({ provider: "fake", externalId: "n/1", name: "Clínica Sorriso", lat: -23.5, lon: -46.6, provenance: prov, ...over });

test("38.02 CP-01: a valid record passes and one without provenance is refused", () => {
  assert.equal(validatePlaceRecord(rec()).ok, true);
  const bad = validatePlaceRecord(rec({ provenance: undefined }));
  assert.equal(bad.ok, false);
  assert.equal(bad.problems[0].code, "missing_provenance");
});

test("38.02 CP-03: an absent field is null and listed as missing, never false", () => {
  const r = validatePlaceRecord(rec({ phone: "1133334444" }));
  assert.equal(r.value.phone, "1133334444");
  assert.equal(r.value.website, null);
  assert.deepEqual(r.value.missing.sort(), ["address", "category", "website"]);
});

test("38.02: the scan request is validated and caps get defaults", () => {
  const ok = validateScanRequest({ lat: -23.5, lon: -46.6, radiusM: 1500 });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.caps.maxResults, 2000);
  assert.equal(ok.value.segment, "all", "the scan is by area; the category comes afterwards");
  assert.equal(ok.value.caps.maxCostUsd, 0);
  const bad = validateScanRequest({ lat: 99, lon: -46.6, radiusM: 5 });
  assert.deepEqual(bad.problems.map((p) => p.code).sort(), ["invalid_lat", "invalid_radius"]);
});

test("38.02 CP-02: a provider that fulfils the port runs the engine without the engine knowing it", async () => {
  assert.deepEqual(providerPortGaps({ id: "x" }).sort(), ["estimate", "license", "search"]);
  const fake = {
    id: "fake", license: { name: "CC0" }, estimate: () => ({ requests: 1, costUsd: 0 }),
    search: async () => ({ records: [rec()], nextPage: null, requestsUsed: 1, costUsd: 0 }),
  };
  const db = createTestDatabase();
  try {
    const repo = createBusinessScanRepo(db);
    const runner = createScanRunner({ repo, providers: [fake] });
    const params = { caps: { maxResults: 10, maxRequests: 5, maxCostUsd: 0 } };
    const id = repo.createScan({ area: { name: "t", lat: -23.5, lon: -46.6, radiusM: 1000 }, segment: "dentist", provider: "fake", params });
    await runner.start(id);
    assert.equal(repo.getScan(id).status, "completed");
    assert.equal(repo.listByScan(id).length, 1);
  } finally { db.close(); }
});
