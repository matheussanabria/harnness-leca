// EP-38.08 (API): the HTTP layer of the location engine, called through the route table with fake request and response.
const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { createTestDatabase } = require("../ui/server/db/connection");
const ctl = require("../ui/server/controllers/business.controller");
const { businessRoutes } = require("../ui/server/routes/business.routes");

const prov = { source: "fake", fetchedAt: 1, method: "t", license: "CC0" };
const fake = (cost = 0) => ({
  id: "fake", label: "Fake", license: { name: "CC0" }, estimate: () => ({ requests: 1, costUsd: cost }),
  search: async () => ({ records: [
    { provider: "fake", externalId: "n/1", name: "Clínica Sorriso", lat: -23.5, lon: -46.6, phone: "1133334444", provenance: prov },
    { provider: "fake", externalId: "w/2", name: "Clínica Sorriso", lat: -23.5001, lon: -46.6, phone: "1133334444", provenance: prov },
  ], nextPage: null, requestsUsed: 1, costUsd: 0 }),
});

function setup(provider) {
  const db = createTestDatabase();
  ctl.seam.db = db;
  ctl.seam.providers = [provider];
  ctl.resetEngine();
  const call = (method, path, body, headers = { "content-type": "application/json", origin: "http://h", host: "h" }) => new Promise((resolve) => {
    const route = businessRoutes.find((r) => r.method === method && (typeof r.path === "string" ? r.path === path : r.path.test(path)));
    if (!route) return resolve({ status: 404 });
    const params = typeof route.path === "string" ? [] : path.match(route.path).slice(1);
    const req = new EventEmitter();
    req.headers = headers;
    req.url = path;
    const res = { writeHead(s) { this.status = s; }, end(b) { resolve({ status: this.status, body: JSON.parse(b) }); } };
    const out = route.handler({ req, res, url: new URL(`http://h${path}`), params });
    if (body !== undefined) setImmediate(() => { req.emit("data", JSON.stringify(body)); req.emit("end"); });
    else setImmediate(() => req.emit("end"));
    return out;
  });
  return { db, call, done: () => { ctl.seam.db = null; ctl.seam.providers = null; ctl.resetEngine(); db.close(); } };
}
const scan = { lat: -23.5, lon: -46.6, radiusM: 1000, provider: "fake" };

test("38.08 API CP-01: a scan is created, runs in the background and lists its places", async () => {
  const t = setup(fake());
  try {
    const created = await t.call("POST", "/api/business/scans", scan);
    assert.equal(created.status, 202);
    await new Promise((r) => setTimeout(r, 50));
    const got = await t.call("GET", `/api/business/scans/${created.body.id}`);
    assert.equal(got.body.scan.status, "completed");
    assert.equal(got.body.places.length, 2);
    const est = await t.call("GET", `/api/business/establishments/${got.body.places[0].id}`);
    assert.equal(est.body.sources[0].record.provenance.license, "CC0");
  } finally { t.done(); }
});

test("38.08 API CP-02: a paid estimate needs the person's confirmation before the scan starts", async () => {
  const t = setup(fake(0.5));
  try {
    const refused = await t.call("POST", "/api/business/scans", scan);
    assert.equal(refused.status, 409);
    assert.equal(refused.body.code, "cost_confirmation_required");
    assert.equal(refused.body.estimate.costUsd, 0.5);
    assert.equal((await t.call("GET", "/api/business/scans")).body.scans.length, 0);
    const ok = await t.call("POST", "/api/business/scans", { ...scan, confirmedCostUsd: 0.5 });
    assert.equal(ok.status, 202);
  } finally { t.done(); }
});

test("38.08 API: invalid requests and foreign origins are refused", async () => {
  const t = setup(fake());
  try {
    const bad = await t.call("POST", "/api/business/scans", { ...scan, radiusM: 5 });
    assert.equal(bad.status, 400);
    assert.equal(bad.body.problems[0].code, "invalid_radius");
    const foreign = await t.call("POST", "/api/business/scans", scan, { "content-type": "application/json", origin: "http://evil", host: "h" });
    assert.equal(foreign.status, 403);
  } finally { t.done(); }
});

test("38.08 API CP-03: duplicate suggestions are listed and a decision is applied", async () => {
  const t = setup(fake());
  try {
    const created = await t.call("POST", "/api/business/scans", scan);
    await new Promise((r) => setTimeout(r, 50));
    const list = await t.call("GET", "/api/business/duplicates");
    assert.equal(list.body.duplicates.length, 1);
    const merged = await t.call("POST", `/api/business/duplicates/${list.body.duplicates[0].id}/decision`, { decision: "merge" });
    assert.equal(merged.status, 200);
    assert.equal((await t.call("GET", `/api/business/scans/${created.body.id}`)).body.places.length, 1);
    const invalid = await t.call("POST", `/api/business/duplicates/${list.body.duplicates[0].id}/decision`, { decision: "x" });
    assert.equal(invalid.status, 400);
  } finally { t.done(); }
});

test("38.08 API: categories and providers are listed", async () => {
  const t = setup(fake());
  try {
    const r = await t.call("GET", "/api/business/categories");
    assert.ok(r.body.categories.some((s) => s.id === "dentist"));
    assert.ok(r.body.categories.some((s) => s.id === "other"));
    assert.equal(r.body.providers[0].id, "fake");
  } finally { t.done(); }
});

test("38.11 and 38.12 API: an invalid tile is refused and demographics say when the Census file is absent", async () => {
  const t = setup(fake());
  const empty = require("node:fs").mkdtempSync(require("node:path").join(require("node:os").tmpdir(), "harness-api-census-"));
  ctl.seam.censusDir = empty;
  try {
    const bad = await t.call("GET", "/api/business/tiles/25/0/0.png");
    assert.equal(bad.status, 400);
    assert.equal(bad.body.code, "invalid_tile");
    const created = await t.call("POST", "/api/business/scans", scan);
    const demo = await t.call("GET", `/api/business/scans/${created.body.id}/demographics`);
    assert.deepEqual(demo.body, { available: false, reason: "no_data" });
    const missing = await t.call("GET", "/api/business/scans/000000000000/demographics");
    assert.equal(missing.status, 404);
  } finally {
    ctl.seam.censusDir = undefined;
    require("node:fs").rmSync(empty, { recursive: true, force: true });
    t.done();
  }
});
