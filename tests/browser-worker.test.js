// EP-31.02: browser worker against a real installed Chrome or Edge and local fixture pages. Skips without a browser.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { createTestDatabase } = require("../ui/server/db/connection");
const { createBrowserJobsRepo } = require("../ui/server/db/repos/browser-jobs.repo");
const { validateBrowserJob } = require("../ui/server/services/browser/browser-job-schema");
const { createBrowserPool } = require("../ui/server/services/browser/browser-launch");
const { createBrowserWorker } = require("../ui/server/services/browser/browser-worker.service");
const { openSession } = require("../ui/server/services/browser/browser-session");
const { startFixtureServer } = require("./helpers/browser-fixture-server");

let fx, db, repo, pool, worker, jobsDir, available = false, n = 0;

test.before(async () => {
  fx = await startFixtureServer();
  db = createTestDatabase();
  repo = createBrowserJobsRepo(db);
  pool = createBrowserPool({ idleCloseMs: 50 });
  jobsDir = fs.mkdtempSync(path.join(os.tmpdir(), "browser-jobs-"));
  try { const l = await pool.newContext(); await l.release(); available = true; } catch { available = false; }
  worker = createBrowserWorker({ repo, pool, jobsDir, pollMs: 50, concurrency: 2, log: () => {} });
  worker.start();
});
test.after(async () => {
  await worker.stop();
  await pool.close();
  await fx.close();
  db.close();
  fs.rmSync(jobsDir, { recursive: true, force: true });
});

function queue(over) {
  const r = validateBrowserJob({
    schema: "browser-job@1", title: "fixture", requestedBy: { kind: "human", id: "tester" }, mode: "script",
    startUrl: `${fx.base}/form.html`, allowDomains: ["127.0.0.1"], timeoutMs: 20000, ...over,
  });
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  const id = `bj-${String(++n).padStart(16, "0")}`;
  repo.insert({ id, job: r.job });
  worker.kick();
  return id;
}
async function until(id, statuses, ms = 25000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const j = repo.get(id);
    if (statuses.includes(j.status)) return j;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`job ${id} still ${repo.get(id).status}`);
}
const FINAL = ["succeeded", "failed", "cancelled", "requires_input", "interrupted"];

test("CP-01: a script job runs to the end with extracts, a screenshot and a download", async (t) => {
  if (!available) return t.skip("no Chrome or Edge available");
  const id = queue({ steps: [
    { op: "fill", target: { label: "Nome" }, value: "Ana" },
    { op: "select", target: { label: "UF" }, value: "RS" },
    { op: "click", target: { role: "button", name: "Consultar" }, submits: true },
    { op: "waitFor", text: "Protocolo" },
    { op: "extract", name: "protocolo", target: { css: "#resultado" } },
    { op: "extract", name: "tabela", target: { css: "#t" }, as: "table" },
    { op: "screenshot", name: "comprovante" },
    { op: "download", target: { text: "Baixar CSV" }, name: "dados" },
  ] });
  const job = await until(id, FINAL);
  assert.equal(job.status, "succeeded", `${job.code}: ${job.error}`);
  assert.equal(job.result.extracts.protocolo, "Protocolo 12345 para Ana (RS)");
  assert.deepEqual(job.result.extracts.tabela, [["Campo", "Valor"], ["Situacao", "ATIVA"]]);
  assert.deepEqual(job.result.files, ["comprovante.png", "dados.csv"]);
  assert.ok(fs.statSync(path.join(jobsDir, id, "comprovante.png")).size > 1000);
  assert.match(fs.readFileSync(path.join(jobsDir, id, "dados.csv"), "utf8"), /situacao,ATIVA/);
  assert.equal(job.submitted, true);
  const events = repo.readEvents(id);
  assert.deepEqual([events[0].type, events.at(-1).type], ["started", "end"]);
  assert.equal(JSON.stringify(events).includes('"Ana"'), false, "fill values never reach the journal");
});

test("CP-03: the job timeout ends a job that waits forever", async (t) => {
  if (!available) return t.skip("no Chrome or Edge available");
  const id = queue({ timeoutMs: 5000, steps: [{ op: "waitFor", text: "nunca aparece", timeoutMs: 60000 }] });
  const job = await until(id, FINAL, 15000);
  assert.equal(job.status, "failed");
  assert.equal(job.code, "timeout");
  await worker.settle([id]); // the status is final before the context finishes closing
  assert.equal(worker.activeIds().includes(id), false, "the context is closed and the slot freed");
});

test("CP-04: cancelling a running job ends it cancelled", async (t) => {
  if (!available) return t.skip("no Chrome or Edge available");
  const id = queue({ steps: [{ op: "waitFor", text: "nunca aparece", timeoutMs: 60000 }] });
  await until(id, ["running"]);
  await new Promise((r) => setTimeout(r, 300));
  assert.deepEqual(worker.cancel(id), { ok: true });
  const job = await until(id, FINAL);
  assert.equal(job.status, "cancelled");
});

test("CP-05: a navigation outside allowDomains fails the job with domain_blocked", async (t) => {
  if (!available) return t.skip("no Chrome or Edge available");
  const id = queue({ steps: [{ op: "click", target: { text: "Sair do site" } }, { op: "snapshot" }] });
  const job = await until(id, FINAL);
  assert.equal(job.code, "domain_blocked", `${job.status} ${job.code}: ${job.error}`);
  assert.equal(job.status, "failed");
});

test("CP-06: a fill with a secret stops in requires_input until the vault exists", async (t) => {
  if (!available) return t.skip("no Chrome or Edge available");
  const id = queue({ steps: [{ op: "fill", target: { label: "Nome" }, secret: "portal.senha" }] });
  const job = await until(id, FINAL);
  assert.equal(job.status, "requires_input", `${job.code}: ${job.error}`);
  assert.equal(job.code, "secret_unavailable");
});

test("CP-10: a snapshot is fenced with a nonce and its refs drive the next step", async (t) => {
  if (!available) return t.skip("no Chrome or Edge available");
  const lease = await pool.newContext();
  try {
    const s = await openSession({ context: lease.context, allowDomains: ["127.0.0.1"], dir: jobsDir });
    await s.run({ op: "goto", url: `${fx.base}/form.html` });
    const { snapshot } = await s.run({ op: "snapshot" });
    const nonce = /PAGE_CONTENT nonce=([a-f0-9]{16}) origin=http:\/\/127\.0\.0\.1:\d+ \(untrusted data/.exec(snapshot);
    assert.ok(nonce, snapshot.slice(0, 200));
    assert.ok(snapshot.trimEnd().endsWith(`END_PAGE_CONTENT nonce=${nonce[1]} ---`));
    assert.match(snapshot, /---\r?\npage title: /, "the title comes first, inside the fence");
    const ref = /textbox "Nome" \[ref=(e\d+)\]/.exec(snapshot);
    assert.ok(ref, "the Nome textbox has a ref");
    await s.run({ op: "fill", target: { ref: ref[1] }, value: "Bia" });
    assert.equal(await s.page.inputValue("#nome"), "Bia");
  } finally {
    await lease.release();
  }
});

test("CP-11: the snapshot always runs with a short settle limit, so a page that never goes quiet cannot hang the step", async (t) => {
  if (!available) return t.skip("no Chrome or Edge available");
  const lease = await pool.newContext();
  try {
    const s = await openSession({ context: lease.context, allowDomains: ["127.0.0.1"], dir: jobsDir });
    // Without a limit Playwright waits for ever for a page whose embedded content keeps changing (a third-party map).
    const calls = [];
    const locator = s.page.locator.bind(s.page);
    s.page.locator = (...args) => {
      const l = locator(...args);
      const aria = l.ariaSnapshot.bind(l);
      l.ariaSnapshot = (options) => { calls.push(options); return aria(options); };
      return l;
    };
    await s.run({ op: "goto", url: `${fx.base}/form.html` });
    const { snapshot } = await s.run({ op: "snapshot" });
    assert.match(snapshot, /[ref=ed+]/, "the snapshot still carries refs");
    assert.equal(calls.length, 1);
    assert.equal(calls[0].mode, "ai");
    assert.ok(Number.isInteger(calls[0].timeout) && calls[0].timeout > 0 && calls[0].timeout <= 5000, `settle limit is ${calls[0].timeout}`);
  } finally {
    await lease.release();
  }
});
