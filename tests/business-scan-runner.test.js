// EP-38.04 and 38.03: asynchronous scan, partial failure, caps, cancel, idempotence, radius query, retention, boot recovery.
const test = require("node:test");
const assert = require("node:assert/strict");
const { createTestDatabase } = require("../ui/server/db/connection");
const { createBusinessScanRepo } = require("../ui/server/db/repos/business-scan.repo");
const { createScanRunner } = require("../ui/server/services/business/scan-runner.service");
const { ProviderError } = require("../ui/server/services/business/scan-contracts");

const prov = { source: "fake", fetchedAt: 1000, method: "test", license: "CC0" };
const place = (n, over = {}) => ({ provider: "fake", externalId: `n/${n}`, name: `Lugar ${n}`, lat: -23.5 + n * 0.0001, lon: -46.6, provenance: prov, ...over });
const area = { name: "t", lat: -23.5, lon: -46.6, radiusM: 2000 };
const caps = (over = {}) => ({ caps: { maxResults: 100, maxRequests: 10, maxCostUsd: 0, ...over } });

function fakeProvider(pages) {
  let call = 0;
  return {
    id: "fake", license: { name: "CC0" }, estimate: () => ({ requests: pages.length, costUsd: 0 }), calls: () => call,
    search: async () => {
      const step = pages[Math.min(call++, pages.length - 1)];
      if (step instanceof Error) throw step;
      return step;
    },
  };
}
function setup(provider, extra = {}) {
  const db = createTestDatabase();
  const repo = createBusinessScanRepo(db);
  const runner = createScanRunner({ repo, providers: [provider], sleep: async () => {}, ...extra });
  const create = (params = caps()) => repo.createScan({ area, segment: "dentist", provider: "fake", params });
  return { db, repo, runner, create };
}

test("38.04 CP-01: a failure on page 3 keeps pages 1 and 2 and ends partially_completed", async () => {
  const page = (n, next) => ({ records: [place(n)], nextPage: next, requestsUsed: 1, costUsd: 0 });
  const p = fakeProvider([page(1, 1), page(2, 2), new ProviderError("bad_response", "quebrou", false)]);
  const { db, repo, runner, create } = setup(p);
  try {
    const id = create();
    await runner.start(id);
    const scan = repo.getScan(id);
    assert.equal(scan.status, "partially_completed");
    assert.equal(scan.code, "bad_response");
    assert.equal(repo.listByScan(id).length, 2);
  } finally { db.close(); }
});

test("38.04: retryable errors are retried with backoff and then recover", async () => {
  const waits = [];
  const p = fakeProvider([new ProviderError("rate_limited", "429", true), { records: [place(1)], nextPage: null, requestsUsed: 1, costUsd: 0 }]);
  const { db, repo, runner, create } = setup(p, { sleep: async (ms) => waits.push(ms), backoffMs: 10 });
  try {
    const id = create();
    await runner.start(id);
    assert.equal(repo.getScan(id).status, "completed");
    assert.deepEqual(waits, [10]);
  } finally { db.close(); }
});

test("38.04 CP-02: reaching the request cap stops the scan and says so", async () => {
  const forever = { records: [place(1)], nextPage: 1, requestsUsed: 1, costUsd: 0 };
  const { db, repo, runner, create } = setup(fakeProvider([forever]));
  try {
    const id = create(caps({ maxRequests: 3 }));
    await runner.start(id);
    const scan = repo.getScan(id);
    assert.equal(scan.status, "partially_completed");
    assert.equal(scan.code, "cap_reached");
    assert.equal(scan.requests, 3);
  } finally { db.close(); }
});

test("38.04 CP-03 and 38.03: the same scan rerun creates no repeated places", async () => {
  const same = { records: [place(1), place(2)], nextPage: null, requestsUsed: 1, costUsd: 0 };
  const { db, repo, runner, create } = setup(fakeProvider([same]));
  try {
    const a = create();
    await runner.start(a);
    const b = create();
    await runner.start(b);
    assert.equal(repo.getScan(b).counts.newPlaces, 0);
    assert.equal(repo.listInRadius({ lat: area.lat, lon: area.lon }, 5000).length, 2);
  } finally { db.close(); }
});

test("38.04: cancelling a scan ends it as cancelled and a finished scan cannot change", async () => {
  const { db, repo, runner, create } = setup(fakeProvider([{ records: [], nextPage: null, requestsUsed: 1, costUsd: 0 }]));
  try {
    const id = create();
    assert.equal(runner.cancel(id), true);
    assert.equal(runner.start(id), null);
    assert.equal(repo.getScan(id).status, "cancelled");
    assert.equal(repo.setStatus(id, "running"), false);
  } finally { db.close(); }
});

test("38.03 CP-01: the radius query returns only places inside the circle", () => {
  const { db, repo, create } = setup(fakeProvider([]));
  try {
    const id = create();
    repo.saveRecord(id, { ...place(1), lat: -23.5, lon: -46.6, address: null, category: null, phone: null, website: null }, 1);
    repo.saveRecord(id, { ...place(2), lat: -23.5, lon: -46.595, address: null, category: null, phone: null, website: null }, 1);
    assert.equal(repo.listInRadius({ lat: -23.5, lon: -46.6 }, 300).length, 1);
    assert.equal(repo.listInRadius({ lat: -23.5, lon: -46.6 }, 1000).length, 2);
  } finally { db.close(); }
});

test("38.03 CP-02: an expired record loses its content and keeps a marker", () => {
  const { db, repo, create } = setup(fakeProvider([]));
  try {
    const id = create();
    const r = place(1, { provenance: { ...prov, retainUntil: 5000 }, address: null, category: null, phone: null, website: null });
    const saved = repo.saveRecord(id, r, 1);
    assert.equal(repo.expireRecords(4000), 0);
    assert.equal(repo.expireRecords(6000), 1);
    const src = repo.getEstablishment(saved.establishmentId).sources[0];
    assert.equal(src.expired, true);
    assert.deepEqual(src.record, {});
  } finally { db.close(); }
});

test("38.04: a scan left running by a dead process is recovered as failed/interrupted", () => {
  const { db, repo, create } = setup(fakeProvider([]));
  try {
    const id = create();
    repo.setStatus(id, "running");
    assert.equal(repo.recoverInterrupted(), 1);
    assert.equal(repo.getScan(id).code, "interrupted");
  } finally { db.close(); }
});
