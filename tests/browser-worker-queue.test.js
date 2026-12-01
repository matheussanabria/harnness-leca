// EP-31.02: worker queue order, drain, missing browser and the engine host routes, with a fake browser.
const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

const { createTestDatabase } = require("../ui/server/db/connection");
const { createBrowserJobsRepo } = require("../ui/server/db/repos/browser-jobs.repo");
const { validateBrowserJob } = require("../ui/server/services/browser/browser-job-schema");
const { createBrowserPool } = require("../ui/server/services/browser/browser-launch");
const { createBrowserWorker } = require("../ui/server/services/browser/browser-worker.service");
const { createDrain } = require("../ui/server/services/engine-host/drain");
const { createHostHandler } = require("../ui/server/services/engine-host/host-routes");
const { TOKEN_HEADER } = require("../ui/server/services/engine-host/protocol");

function spec(over = {}) {
  const r = validateBrowserJob({ schema: "browser-job@1", title: "t", requestedBy: { kind: "human", id: "x" }, mode: "script",
    startUrl: "http://127.0.0.1:9/", allowDomains: ["127.0.0.1"], steps: [{ op: "snapshot" }], ...over });
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  return r.job;
}
const fakePool = () => ({ newContext: async () => ({ context: {}, release: async () => {} }), close: async () => {} });
/** A fake session: every step resolves after `ms`, or never when hang is true. */
const fakeOpen = (log, { ms = 5, hang = false } = {}) => async () => ({
  run: (step) => { log.push(step.op); return hang && step.op !== "goto" ? new Promise(() => {}) : new Promise((r) => setTimeout(() => r({}), ms)); },
});
async function until(repo, id, statuses) {
  for (let i = 0; i < 200; i++) { if (statuses.includes(repo.get(id).status)) return repo.get(id); await new Promise((r) => setTimeout(r, 10)); }
  throw new Error(`still ${repo.get(id).status}`);
}

test("CP-02: high priority runs first when only one job runs at a time", async () => {
  const db = createTestDatabase();
  const repo = createBrowserJobsRepo(db);
  const order = [];
  const worker = createBrowserWorker({ repo, pool: fakePool(), jobsDir: "x", concurrency: 1, log: () => {},
    open: async () => ({ run: async (s) => { if (s.op === "goto") order.push(s.url); return {}; } }) });
  try {
    repo.insert({ id: "low", job: spec({ priority: "low", startUrl: "http://127.0.0.1:9/low" }), now: 1 });
    repo.insert({ id: "high", job: spec({ priority: "high", startUrl: "http://127.0.0.1:9/high" }), now: 2 });
    repo.insert({ id: "inter", job: (() => { const { steps, ...j } = spec(); return { ...j, mode: "interactive", steps: [] }; })(), now: 0 });
    worker.start(20);
    await until(repo, "low", ["succeeded"]);
    assert.deepEqual(order, ["http://127.0.0.1:9/high", "http://127.0.0.1:9/low"]);
    assert.equal(repo.get("inter").status, "queued", "interactive jobs wait for EP-31.05");
  } finally {
    await worker.stop();
    db.close();
  }
});

test("CP-08: the drain counts running browser jobs and a forced restart ends them interrupted", async () => {
  const db = createTestDatabase();
  const repo = createBrowserJobsRepo(db);
  let idle = 0;
  /** @type {ReturnType<typeof createDrain> | undefined} */
  let drain;
  const worker = createBrowserWorker({ repo, pool: fakePool(), jobsDir: "x", log: () => {}, open: fakeOpen([], { hang: true }), refusing: () => Boolean(drain?.refusing()) });
  drain = createDrain({ onIdle: () => { idle++; }, activeRuns: () => worker.activeIds(), interruptRun: (id) => worker.interrupt(id), pollMs: 10 });
  try {
    repo.insert({ id: "j", job: spec() });
    worker.start(10);
    await until(repo, "j", ["running"]);
    assert.equal(drain.begin().active, 1);
    repo.insert({ id: "k", job: spec() });
    worker.kick();
    assert.equal(repo.get("k").status, "queued", "no new job is taken while draining");
    drain.force();
    await until(repo, "j", ["interrupted"]);
    assert.equal(repo.get("j").code, "host_restart");
    assert.equal(idle, 1);
    assert.equal(repo.get("k").status, "queued", "the freed slot is not refilled while draining");
  } finally {
    await worker.stop();
    db.close();
  }
});

test("CP-09: without a browser the job fails with browser_unavailable", async () => {
  const db = createTestDatabase();
  const repo = createBrowserJobsRepo(db);
  const pool = createBrowserPool({ launch: async () => { throw new Error("No browser found"); } });
  const worker = createBrowserWorker({ repo, pool, jobsDir: "x", log: () => {} });
  try {
    repo.insert({ id: "j", job: spec() });
    worker.start(10);
    const job = await until(repo, "j", ["failed"]);
    assert.equal(job.code, "browser_unavailable");
  } finally {
    await worker.stop();
    db.close();
  }
});

test("CP-07: host routes create, list, read, follow and cancel browser jobs", async () => {
  const db = createTestDatabase();
  const repo = createBrowserJobsRepo(db);
  const worker = createBrowserWorker({ repo, pool: fakePool(), jobsDir: "x", log: () => {}, open: fakeOpen([], { hang: true }) });
  worker.start(10);
  const handler = createHostHandler({ token: "tok", version: "t", startedAt: "now", onShutdown: () => {}, browser: { repo, worker } });
  const server = http.createServer((req, res) => handler(req, res));
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, p, body, token = "tok") => {
    const res = await fetch(base + p, { method, headers: { [TOKEN_HEADER]: token, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, body: await res.json() };
  };
  try {
    assert.equal((await call("GET", "/browser/jobs", null, "bad")).status, 401);
    const bad = await call("POST", "/browser/jobs", { schema: "browser-job@1" });
    assert.equal(bad.status, 400);
    assert.ok(bad.body.errors.length > 0);
    const created = await call("POST", "/browser/jobs", { ...spec(), steps: [{ op: "fill", target: { label: "N" }, value: "segredo-visivel" }] });
    assert.equal(created.status, 201);
    const id = created.body.id;
    assert.match(id, /^bj-[a-f0-9]{16}$/);
    assert.equal(created.body.job.spec.steps[0].value, "[redacted]");
    await until(repo, id, ["running"]);
    assert.deepEqual((await call("GET", "/browser/jobs")).body.jobs.map((j) => [j.id, j.status, "spec" in j]), [[id, "running", false]]);
    assert.equal((await call("GET", `/browser/jobs/${id}`)).body.job.status, "running");
    const ev = await call("GET", `/browser/jobs/${id}/events?from=0`);
    assert.equal(ev.body.events[0].type, "started");
    assert.equal((await call("POST", `/browser/jobs/${id}/cancel`)).status, 202);
    await until(repo, id, ["cancelled"]);
    assert.equal((await call("POST", `/browser/jobs/${id}/cancel`)).status, 409);
    assert.equal((await call("GET", "/browser/jobs/bj-0000000000000000")).status, 404);
  } finally {
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await worker.stop();
    db.close();
  }
});
