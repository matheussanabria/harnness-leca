// EP-31.01: browser job lifecycle and the queue repository (migration 030) on an in-memory database.
const test = require("node:test");
const assert = require("node:assert/strict");

const { createTestDatabase } = require("../ui/server/db/connection");
const { createBrowserJobsRepo } = require("../ui/server/db/repos/browser-jobs.repo");
const { validateBrowserJob } = require("../ui/server/services/browser/browser-job-schema");
const { checkTransition, FINAL, STATES } = require("../ui/server/services/browser/browser-job-state");

function job(over = {}) {
  const r = validateBrowserJob({
    schema: "browser-job@1", title: "Teste", requestedBy: { kind: "human", id: "matheus" }, mode: "script",
    startUrl: "http://127.0.0.1:4500/", allowDomains: ["127.0.0.1"],
    steps: [{ op: "fill", target: { label: "Nome" }, value: "Ana" }, { op: "click", target: { ref: "e2" }, submits: true }], ...over,
  });
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  return r.job;
}
function fixture() {
  const db = createTestDatabase();
  return { db, repo: createBrowserJobsRepo(db) };
}

test("CP-07: transitions outside the lifecycle are refused and final states never change", () => {
  for (const s of FINAL) for (const to of STATES) assert.equal(checkTransition(s, to).ok, false, `${s} -> ${to}`);
  assert.equal(checkTransition("queued", "succeeded").ok, false);
  assert.equal(checkTransition("running", "waiting_approval").ok, true);
  const { db, repo } = fixture();
  try {
    repo.insert({ id: "j1", job: job(), now: 1000 });
    assert.equal(repo.setStatus("j1", "succeeded").code, "invalid_transition");
    assert.equal(repo.setStatus("j1", "running", { now: 2000 }).job.startedAt, 2000);
    const done = repo.setStatus("j1", "succeeded", { now: 3000, result: { situacao: "ATIVA" } });
    assert.equal(done.job.finishedAt, 3000);
    assert.deepEqual(done.job.result, { situacao: "ATIVA" });
    assert.equal(repo.setStatus("j1", "running").code, "invalid_transition");
    assert.equal(repo.setStatus("nope", "running").code, "not_found");
  } finally {
    db.close();
  }
});

test("CP-08: a job running at restart becomes interrupted and a submitted one needs a check before running again", () => {
  const { db, repo } = fixture();
  try {
    repo.insert({ id: "a", job: job() });
    repo.insert({ id: "b", job: job() });
    repo.insert({ id: "c", job: job() });
    repo.setStatus("a", "running");
    repo.setStatus("b", "running");
    repo.setProgress("b", { stepIndex: 2, submitted: true });
    assert.equal(repo.markInterruptedAtBoot(), 2);
    assert.equal(repo.get("a").status, "interrupted");
    assert.equal(repo.get("a").unknownSubmission, false);
    assert.equal(repo.get("b").unknownSubmission, true);
    assert.equal(repo.get("c").status, "queued", "queued jobs are untouched");
    assert.equal(repo.setStatus("b", "queued").code, "unknown_submission");
    assert.equal(repo.setStatus("b", "requires_input").ok, true);
    assert.equal(repo.setStatus("b", "running").job.unknownSubmission, false, "a person confirmed the outside state");
    assert.equal(repo.setStatus("a", "queued").ok, true, "a job with no submission may be queued again by a person");
  } finally {
    db.close();
  }
});

test("CP-09: events are idempotent by seq and never store a fill value", () => {
  const { db, repo } = fixture();
  try {
    repo.insert({ id: "j", job: job() });
    const fill = { op: "fill", target: { label: "Nome" }, value: "Ana" };
    assert.equal(repo.appendEvents("j", [{ seq: 0, type: "step", step: fill }, { seq: 1, type: "step", step: { op: "click", target: { ref: "e2" } } }]), 2);
    assert.equal(repo.appendEvents("j", [{ seq: 1, type: "step", step: { op: "snapshot" } }, { seq: 2, type: "done" }]), 1);
    const events = repo.readEvents("j");
    assert.deepEqual(events.map((e) => e.seq), [0, 1, 2]);
    assert.equal(events[0].step.value, "[redacted]");
    assert.equal(events[1].step.op, "click");
    assert.equal(JSON.stringify(events).includes("Ana"), false);
    assert.equal(repo.get("j").lastSeq, 2);
    assert.deepEqual(repo.readEvents("j", 2).map((e) => e.type), ["done"]);
  } finally {
    db.close();
  }
});

test("queue order, listing and pruning", () => {
  const { db, repo } = fixture();
  try {
    repo.insert({ id: "low", job: job({ priority: "low" }), now: 1 });
    repo.insert({ id: "n1", job: job({ project: "contabil" }), now: 2 });
    repo.insert({ id: "high", job: job({ priority: "high" }), now: 3 });
    assert.equal(repo.nextQueued().id, "high");
    assert.deepEqual(repo.list({ project: "contabil" }).map((j) => j.id), ["n1"]);
    for (const id of ["low", "n1", "high"]) { repo.setStatus(id, "running"); repo.setStatus(id, "failed", { now: 10, code: "x" }); }
    repo.appendEvents("low", [{ seq: 0, type: "done" }]);
    assert.equal(repo.pruneFinished(1), 2);
    assert.equal(repo.list().length, 1);
    assert.equal(repo.list()[0].id, "high", "ties on finished_at keep the newest row");
    assert.equal(repo.get("low"), null);
    assert.equal(repo.readEvents("low").length, 0, "events go with the pruned job");
  } finally {
    db.close();
  }
});
