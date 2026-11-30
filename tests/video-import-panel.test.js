// @ts-check
// EP-28.08 part 2: the import route of the video panel, the `import` queue job, origin in the state and migration 028.
// A fake probe replaces ffprobe; roots point to a temp folder.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "harness import "));
const FROM = fs.mkdtempSync(path.join(os.tmpdir(), "harness origem "));
process.env.HARNESS_ROOT = ROOT;
delete process.env.HARNESS_PROJECTS_DIR;
process.env.HARNESS_VIDEO_IMPORT_ROOTS = FROM;
for (const d of ["projects/demo", "projects/_template", "global"]) fs.mkdirSync(path.join(ROOT, d), { recursive: true });
const { seam } = require("../ui/server/services/video-import-check.service");
seam.probe = async () => ({ probe: { durationMs: 1000 }, warnings: [] });
const { createServer } = require("../ui/server");
const { openDatabase } = require("../ui/server/db/connection");
const { migrate, listMigrations, MIGRATIONS_DIR } = require("../ui/server/db/migrate");

let server; let base = "";
test.before(async () => {
  server = createServer();
  await new Promise((r) => server.listen(0, "127.0.0.1", () => r(undefined)));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => {
  server.closeAllConnections(); server.close(); await new Promise((r) => setTimeout(r, 250));
  require("../ui/server/db/connection").closeDb(); removeDir(ROOT); removeDir(FROM);
});

const call = (/** @type {string} */ m, /** @type {string} */ p, /** @type {any} */ b) =>
  fetch(base + p, { method: m, headers: { Origin: base, ...(b ? { "Content-Type": "application/json" } : {}) }, body: b ? JSON.stringify(b) : undefined });
const importOf = (/** @type {string} */ id, /** @type {any} */ b) => call("POST", `/api/project/demo/video/${id}/import`, b);
const state = async (/** @type {string} */ id) => (await (await call("GET", `/api/project/demo/video/${id}/state`)).json()).state;
const waitFor = async (/** @type {() => Promise<boolean>} */ cond) => {
  for (let i = 0; i < 100; i++) { if (await cond()) return; await new Promise((r) => setTimeout(r, 50)); }
  assert.fail("timeout");
};

test("CP-11: the panel route queues an import job and the state shows the origin without the original path", async () => {
  const file = path.join(FROM, "live.mp4");
  fs.writeFileSync(file, "video bytes");
  const res = await importOf("live", { path: file, name: "live-2h.mp4" });
  assert.equal(res.status, 202);
  const { ok, job, sizeBytes } = await res.json();
  assert.equal(ok, true);
  assert.equal(sizeBytes, 11, "the size sits beside the job so the panel can show GB while copying");
  assert.equal(job.kind, "import");
  assert.ok(["queued", "running", "done"].includes(job.status));
  await waitFor(async () => (await state("live")).lastJob?.status === "done");
  const s = await state("live");
  assert.equal(s.lastJob.result.output, "bruto/live-2h.mp4");
  assert.deepEqual(s.sources, ["bruto/live-2h.mp4"]);
  await waitFor(async () => (await state("live")).origin?.sha256 != null);
  const { origin } = await state("live");
  assert.deepEqual(Object.keys(origin).sort(), ["hashedAt", "method", "name", "sha256", "sizeBytes"]);
  assert.equal(origin.name, "live-2h.mp4");
  assert.equal(origin.sizeBytes, 11);
  assert.ok(!JSON.stringify(s).includes("originalPath") && !JSON.stringify(s).includes(FROM), "no server path in the state");
  assert.equal((await state("empty")).origin, null);
});

test("CP-12: the import route answers each error with its code, roots only for a path outside them", async () => {
  const ok = path.join(FROM, "ok.mp4");
  fs.writeFileSync(ok, "x");
  const outside = path.join(os.tmpdir(), "fora-da-raiz.mp4");
  const out = await importOf("err", { path: outside });
  assert.equal(out.status, 403);
  const body = await out.json();
  assert.equal(body.code, "outside_roots");
  assert.deepEqual(body.roots.map((r) => fs.realpathSync.native(r)), [fs.realpathSync.native(FROM)]);
  assert.ok(!JSON.stringify(body).includes("fora-da-raiz"), "the requested path is not echoed");
  const status = async (/** @type {any} */ b) => { const r = await importOf("err", b); const j = await r.json(); return [r.status, j.code, j.roots]; };
  assert.deepEqual(await status({ path: path.join(FROM, "nao-existe.mp4") }), [404, "not_a_file", undefined]);
  fs.writeFileSync(path.join(FROM, "nota.txt"), "x");
  assert.deepEqual(await status({ path: path.join(FROM, "nota.txt") }), [400, "not_a_video", undefined]);
  assert.deepEqual(await status({ path: ok, name: "../x.mp4" }), [400, "invalid_name", undefined]);
  assert.equal((await importOf("err", { path: 5 })).status, 400);
  assert.equal((await importOf("err", { path: ok, name: 5 })).status, 400);
  fs.mkdirSync(path.join(ROOT, "projects", "demo", "video", "err", "bruto"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "projects", "demo", "video", "err", "bruto", "ok.mp4"), "old");
  assert.deepEqual(await status({ path: ok }), [409, "file_exists", undefined]);
  assert.equal((await call("POST", "/api/project/nada/video/err/import", { path: ok })).status, 404);
  const saved = process.env.HARNESS_VIDEO_IMPORT_ROOTS;
  delete process.env.HARNESS_VIDEO_IMPORT_ROOTS;
  try { assert.deepEqual(await status({ path: ok, name: "novo.mp4" }), [409, "import_disabled", undefined]); } finally { process.env.HARNESS_VIDEO_IMPORT_ROOTS = saved; }
});

test("CP-12: a second import of a busy video answers video_busy", async () => {
  const file = path.join(FROM, "busy.mp4");
  fs.writeFileSync(file, "x");
  const { queue } = require("../ui/server/controllers/video.controller");
  const first = await importOf("busy", { path: file });
  assert.equal(first.status, 202);
  const second = await importOf("busy", { path: file, name: "busy-2.mp4" });
  if (queue.busyWith("demo", "busy")) assert.equal(second.status, 409);
  else assert.ok([202, 409].includes(second.status)); // the first job already ended
});

test("CP-13: migration 028 keeps the rows written after 027 and accepts the kind import", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "migr "));
  const db = openDatabase({ path: ":memory:", migrate: false });
  try {
    for (const m of listMigrations(MIGRATIONS_DIR).filter((x) => x.number <= 27)) {
      fs.writeFileSync(path.join(dir, `${m.name}.js`), `module.exports = require(${JSON.stringify(m.file)});\n`);
    }
    migrate(db, { dir });
    const insert = (/** @type {string} */ id, /** @type {string} */ kind) => db.prepare(
      "INSERT INTO video_jobs (id, slug, video_id, kind, spec, timeout_ms, status, percent, created_at) VALUES (?, 'demo', 'v', ?, '{}', 1000, 'done', 100, 1)").run(id, kind);
    insert("a", "render"); insert("b", "cuts");
    assert.throws(() => insert("c", "import"), /CHECK/);
    // Only up to 028 here: 029 (EP-28.05) removes the CHECK this test still expects, and has its own test.
    const m28 = listMigrations(MIGRATIONS_DIR).find((x) => x.number === 28);
    fs.writeFileSync(path.join(dir, `${m28.name}.js`), `module.exports = require(${JSON.stringify(m28.file)});
`);
    assert.deepEqual(migrate(db, { dir }).applied.filter((n) => n.startsWith("028")), ["028-video-jobs-import-kind"]);
    insert("c", "import");
    assert.deepEqual(db.prepare("SELECT id, kind FROM video_jobs ORDER BY id").all().map((r) => `${r.id}:${r.kind}`), ["a:render", "b:cuts", "c:import"]);
    assert.throws(() => insert("d", "other"), /CHECK/);
    const idx = db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'video_jobs' AND name LIKE 'video_jobs_%' ORDER BY name").all();
    assert.deepEqual(idx.map((r) => r.name), ["video_jobs_status_idx", "video_jobs_video_idx"]);
    assert.equal(db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'video_jobs_old'").get(), undefined);
  } finally { db.close(); removeDir(dir); }
});
