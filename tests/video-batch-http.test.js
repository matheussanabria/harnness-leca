// @ts-check
// EP-28.05: the batch routes through the real HTTP server (fake render and check, no ffmpeg), and the nested output path.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "harness lote http "));
process.env.HARNESS_ROOT = ROOT;
delete process.env.HARNESS_PROJECTS_DIR;
for (const d of ["projects/demo", "projects/_template", "global"]) fs.mkdirSync(path.join(ROOT, d), { recursive: true });
const { seam } = require("../ui/server/services/video-batch-job.service");
const { createServer } = require("../ui/server");

let server; let base = "";
test.before(async () => {
  server = createServer();
  await new Promise((r) => server.listen(0, "127.0.0.1", () => r(undefined)));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => { server.closeAllConnections(); server.close(); await new Promise((r) => setTimeout(r, 250)); require("../ui/server/db/connection").closeDb(); removeDir(ROOT); });

const dir = path.join(ROOT, "projects", "demo", "video", "live");
fs.mkdirSync(path.join(dir, "trabalho"), { recursive: true });
fs.mkdirSync(path.join(dir, "bruto"), { recursive: true });
fs.writeFileSync(path.join(dir, "bruto", "live.mp4"), "x");
const mk = (/** @type {string} */ id, /** @type {string} */ state) => ({ id, origin: "manual", state, startMs: 1000, endMs: 41000, target: "reels", title: `Recorte ${id}` });
const saveList = (/** @type {number} */ rev, /** @type {any[]} */ items) =>
  fs.writeFileSync(path.join(dir, "trabalho", "recortes.json"), JSON.stringify({ schema: "video-clips@1", source: "bruto/live.mp4", rev, items }));
const renderRoute = "/api/project/demo/video/live/clips/render";
const post = (/** @type {any} */ body, /** @type {boolean} */ origin = true) =>
  fetch(base + renderRoute, { method: "POST", headers: { ...(origin ? { Origin: base } : {}), "Content-Type": "application/json" }, body: JSON.stringify(body) });
const batchOnDisk = () => path.join(dir, "trabalho", "lote.json");
const getBatch = async () => (await (await fetch(`${base}/api/project/demo/video/live/clips/batch`)).json());

/** @type {string[]} */ const rendered = [];
/** @type {(() => void) | null} */ let release = null;
const gate = new Promise((resolve) => { release = () => resolve(undefined); });
seam.prepareEdit = /** @type {any} */ (async (/** @type {string} */ _d, /** @type {any} */ request) => ({ request }));
seam.renderVideo = /** @type {any} */ (async (/** @type {string} */ d, /** @type {any} */ _edit, /** @type {any} */ options) => {
  rendered.push(options.outputDir);
  await gate;
  const out = path.join(d, ...options.outputDir.split("/"));
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "final.mp4"), "video");
  return { output: `${options.outputDir}/final.mp4`, durationMs: 40000 };
});
seam.checkAfterRender = /** @type {any} */ (async () => ({ status: "ok", report: null, sheet: null, problems: [] }));

test("CP-06: an old rev, an empty list or a busy video is refused and nothing is rendered", async () => {
  saveList(3, [mk("c1", "accepted"), mk("c2", "pending")]);
  const old = await post({ rev: 2 });
  assert.equal(old.status, 409);
  assert.equal((await old.json()).code, "stale_clips");
  assert.equal((await post({})).status, 400);
  saveList(4, [mk("c2", "pending")]);
  const empty = await post({ rev: 4 });
  assert.equal(empty.status, 400);
  assert.equal((await empty.json()).code, "no_clips");
  saveList(5, [mk("c1", "accepted"), mk("c2", "pending")]);
  assert.equal((await post({ rev: 5 }, false)).status, 403, "same-origin guard");
  assert.deepEqual(rendered, []);
  assert.ok(!fs.existsSync(batchOnDisk()), "a refusal writes no batch");
  assert.deepEqual(await getBatch(), { ok: true, batch: null });

  const first = await post({ rev: 5 });
  assert.equal(first.status, 202);
  const started = await first.json();
  assert.equal(started.ok, true);
  assert.equal(started.job.kind, "clips");
  assert.deepEqual(started.batch.items.map((/** @type {any} */ i) => `${i.clipId}:${i.folder}`), ["c1:c1-recorte-c1"]);
  assert.equal(started.batch.jobId, started.job.id);
  assert.equal(started.batch.approvedRev, 5);
  const busy = await post({ rev: 5 });
  assert.equal(busy.status, 409);
  assert.equal((await busy.json()).code, "video_busy");
  await new Promise((r) => setTimeout(r, 100));
  assert.deepEqual(rendered, ["saida/recortes/c1-recorte-c1"], "only the first request rendered, only the accepted clip");

  /** @type {() => void} */ (release)();
  for (let i = 0; i < 100 && (await getBatch()).batch.items[0].status !== "done"; i++) await new Promise((r) => setTimeout(r, 50));
  const { batch } = await getBatch();
  assert.deepEqual(Object.keys(batch).sort(), ["approvedAt", "approvedBy", "approvedRev", "items", "jobId", "schema"]);
  assert.deepEqual(Object.keys(batch.items[0]).sort(), ["approved", "check", "clipId", "code", "durationMs", "error", "folder", "output", "status", "target", "title"]);
  assert.equal(batch.items[0].status, "done");
  assert.equal(batch.items[0].approved, false, "computed per item, never stored");
  assert.ok(!("snapshot" in batch), "the approved snapshot stays on the server");
  assert.ok(!JSON.stringify(batch).includes(ROOT.split(path.sep).join("/")) && !JSON.stringify(batch).includes("\\"), "no absolute path");
});

test("the output route serves one folder level of recortes/ and nothing else", async () => {
  const folder = path.join(dir, "saida", "recortes", "c1-recorte-c1");
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, "conferencia.md"), "# ok");
  const url = (/** @type {string} */ name) => `${base}/api/project/demo/video/live/output/${name}`;
  assert.equal((await fetch(url("recortes/c1-recorte-c1/final.mp4"))).status, 200);
  const md = await fetch(url("recortes/c1-recorte-c1/conferencia.md"));
  assert.equal(await md.text(), "# ok");
  assert.match(md.headers.get("content-disposition") || "", /filename="conferencia\.md"/);
  for (const bad of ["recortes/a.b/final.mp4", "recortes/c1-recorte-c1/x/final.mp4", "recortes/c1-recorte-c1/aprovacao.json", "recortes/final.mp4", "../trabalho/lote.json", "recortes/%2e%2e/final.mp4"]) {
    assert.equal((await fetch(url(bad))).status, 404, bad);
  }
});
