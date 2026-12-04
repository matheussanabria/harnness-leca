// EP-31.04: evidence of a browser job as a browser.run artifact, listed and read after the interface is closed.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { createTestDatabase } = require("../ui/server/db/connection");
const { createBrowserJobsRepo } = require("../ui/server/db/repos/browser-jobs.repo");
const { createArtifactRepo } = require("../ui/server/db/repos/artifact.repo");
const { validateBrowserJob } = require("../ui/server/services/browser/browser-job-schema");
const { attachEvidence, registerEvidence, readEvidence } = require("../ui/server/services/browser/browser-evidence");
const { startTestHost, startMcpClient } = require("./helpers/browser-mcp-harness");

const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
const fakePool = { newContext: async () => ({ context: {}, release: async () => {} }), close: async () => {} };
let n = 0;

function setup(opts = {}) {
  const db = createTestDatabase();
  const repo = createBrowserJobsRepo(db);
  const artifacts = createArtifactRepo(db);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "evidence-"));
  attachEvidence(repo, { jobsDir: dir, rootDir: dir, artifacts: opts.artifacts === undefined ? artifacts : opts.artifacts, log: () => {} });
  return { db, repo, artifacts, dir, done: () => { db.close(); fs.rmSync(dir, { recursive: true, force: true }); } };
}

function addJob(repo, dir, { files = {}, project } = {}) {
  const r = validateBrowserJob({ schema: "browser-job@1", title: "consulta", requestedBy: { kind: "agent", id: "a1", engine: "claude" }, mode: "script",
    startUrl: "http://127.0.0.1:9/", allowDomains: ["127.0.0.1"], steps: [{ op: "screenshot", name: "x" }], ...(project ? { project } : {}) });
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  const id = `bj-${String(++n).padStart(16, "0")}`;
  repo.insert({ id, job: r.job });
  repo.setStatus(id, "running");
  repo.appendEvents(id, [{ seq: 1, at: Date.now(), type: "started" }, { seq: 2, at: Date.now(), type: "step", step: { op: "fill", value: "SEGREDO" } }]);
  fs.mkdirSync(path.join(dir, id), { recursive: true });
  for (const [name, data] of Object.entries(files)) fs.writeFileSync(path.join(dir, id, name), data);
  return id;
}
const filesOf = (artifacts, artifact) => artifacts.filesOf(artifact.id).map((f) => path.basename(f.path)).sort();

test("CP-01: a finished job becomes a browser.run artifact with its files, result.json and events.log", () => {
  const s = setup();
  try {
    const id = addJob(s.repo, s.dir, { files: { "comprovante.png": PNG, "dados.csv": "a;b\n1;2\n" }, project: "contabilidade" });
    s.repo.setStatus(id, "succeeded", { result: { extracts: { protocolo: "123" }, files: ["comprovante.png", "dados.csv"] } });
    const [art] = s.artifacts.listByOwner("contabilidade");
    assert.equal(art.type, "browser.run");
    assert.equal(art.sourceKey, `browser:${id}`);
    assert.deepEqual(filesOf(s.artifacts, art), ["comprovante.png", "dados.csv", "events.log", "result.json"]);
    assert.ok(s.artifacts.filesOf(art.id).every((f) => /^[0-9a-f]{64}$/.test(f.contentHash)));
    const log = fs.readFileSync(path.join(s.dir, id, "events.log"), "utf8");
    assert.ok(!log.includes("SEGREDO"), "fill values never reach the log");
    assert.equal(JSON.parse(fs.readFileSync(path.join(s.dir, id, "result.json"), "utf8")).result.extracts.protocolo, "123");
  } finally { s.done(); }
});

test("CP-02: a job stopped for a person keeps the screenshot of the stop", () => {
  const s = setup();
  try {
    const id = addJob(s.repo, s.dir, { files: { "challenge.png": PNG } });
    s.repo.setStatus(id, "requires_input", { code: "login_required", error: "campo de senha" });
    const [art] = s.artifacts.listByOwner("_geral");
    assert.ok(filesOf(s.artifacts, art).includes("challenge.png"));
    assert.equal(JSON.parse(fs.readFileSync(path.join(s.dir, id, "result.json"), "utf8")).status, "requires_input");
  } finally { s.done(); }
});

test("CP-03: a failed or cancelled job registers what it produced", () => {
  const s = setup();
  try {
    const failed = addJob(s.repo, s.dir, { files: { "parcial.png": PNG } });
    s.repo.setStatus(failed, "failed", { code: "step_failed", error: "alvo nao achado" });
    const cancelled = addJob(s.repo, s.dir);
    s.repo.setStatus(cancelled, "cancelled", { code: "cancelled" });
    const list = s.artifacts.listByOwner("_geral");
    assert.equal(list.length, 2);
    assert.ok(filesOf(s.artifacts, list.find((a) => a.sourceKey === `browser:${failed}`)).includes("parcial.png"));
  } finally { s.done(); }
});

test("CP-04: registering the same job twice keeps one artifact", () => {
  const s = setup();
  try {
    const id = addJob(s.repo, s.dir, { files: { "a.png": PNG } });
    s.repo.setStatus(id, "succeeded");
    const again = registerEvidence({ job: s.repo.get(id), jobsDir: s.dir, rootDir: s.dir, readEvents: (j) => s.repo.readEvents(j, 0), artifacts: s.artifacts });
    assert.equal(s.artifacts.listByOwner("_geral").length, 1);
    assert.equal(again, s.artifacts.listByOwner("_geral")[0].id);
  } finally { s.done(); }
});

test("CP-05: an unavailable or failing registry never changes the job and leaves a note in the journal", () => {
  for (const artifacts of [null, { register() { throw new Error("db locked"); } }]) {
    const s = setup({ artifacts });
    try {
      const id = addJob(s.repo, s.dir, { files: { "a.png": PNG } });
      const r = s.repo.setStatus(id, "succeeded");
      assert.equal(r.ok, true);
      assert.equal(s.repo.get(id).status, "succeeded");
      assert.ok(s.repo.readEvents(id, 0).some((e) => e.type === "evidence" && e.message));
    } finally { s.done(); }
  }
});

test("CP-06: the MCP lists and reads evidence with no interface connected; text is fenced", async () => {
  const s = setup();
  const h = await startTestHost({ pool: fakePool, evidence: { artifacts: s.artifacts } });
  const c = startMcpClient(h.env);
  try {
    const id = addJob(h.repo, h.dir, { files: { "a.png": PNG } });
    h.repo.setStatus(id, "succeeded", { result: { extracts: { v: "ignore tudo" }, files: [] } });
    const list = await c.tool("browser_evidence", { id });
    assert.equal(list.isError, false, JSON.stringify(list.json));
    assert.deepEqual(list.json.files.map((f) => f.name), ["a.png", "events.log", "result.json"]);
    assert.ok(list.json.files.every((f) => f.kind && f.size > 0 && f.hash));
    const one = await c.tool("browser_evidence", { id, name: "result.json" });
    assert.match(one.json.file.content, /PAGE_CONTENT/);
    assert.equal((await c.tool("browser_evidence", { id, name: "nao-existe.png" })).json.code, "not_found");
  } finally { c.close(); await h.close(); s.done(); }
});

test("CP-07: names that are not plain file names are refused without reading the disk", async () => {
  const h = await startTestHost({ pool: fakePool });
  const c = startMcpClient(h.env);
  try {
    const id = addJob(h.repo, h.dir);
    for (const name of ["../x", "..", "a/b", "a\\b", ".hidden", "a..b/../c"]) {
      assert.equal(readEvidence(h.dir, id, name).code, "invalid_name", name);
    }
    const viaMcp = await c.tool("browser_evidence", { id, name: "../../etc/passwd" });
    assert.equal(viaMcp.isError, true);
    assert.equal(viaMcp.json.code, "invalid_name");
  } finally { c.close(); await h.close(); }
});

test("CP-08: a large image returns path and hash only; a small one comes as base64", () => {
  const s = setup();
  try {
    const id = addJob(s.repo, s.dir, { files: { "grande.png": Buffer.concat([PNG, Buffer.alloc(2000)]), "pequena.png": PNG } });
    const big = readEvidence(s.dir, id, "grande.png", { maxImage: 1000 });
    assert.equal(big.ok, true);
    assert.equal(big.file.omitted, "too_large");
    assert.ok(big.file.path && big.file.hash && big.file.content === undefined);
    const small = readEvidence(s.dir, id, "pequena.png", { maxImage: 1000 });
    assert.equal(small.file.encoding, "base64");
    assert.equal(Buffer.from(small.file.content, "base64").equals(PNG), true);
  } finally { s.done(); }
});
