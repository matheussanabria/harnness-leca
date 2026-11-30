// @ts-check
// EP-28.05: retry of the failed or cancelled clips of a batch, through the real HTTP server (fake render, no ffmpeg).
// Follow-ups of CP-04 (isolated failure) and CP-05 (cancel): the clips that finished are not rendered again.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "harness lote retry "));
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
const mk = (/** @type {string} */ id) => ({ id, origin: "manual", state: "accepted", startMs: 1000, endMs: 41000, target: "reels", title: `Recorte ${id}` });
fs.writeFileSync(path.join(dir, "trabalho", "recortes.json"), JSON.stringify({ schema: "video-clips@1", source: "bruto/live.mp4", rev: 7, items: [mk("c1"), mk("c2"), mk("c3")] }));
const url = (/** @type {string} */ tail) => `${base}/api/project/demo/video/live/${tail}`;
const post = (/** @type {string} */ tail, /** @type {any} */ body, origin = true) =>
  fetch(url(tail), { method: "POST", headers: { ...(origin ? { Origin: base } : {}), "Content-Type": "application/json" }, body: JSON.stringify(body) });
const getBatch = async () => (await (await fetch(url("clips/batch"))).json()).batch;
const statuses = async () => (await getBatch()).items.map((/** @type {any} */ i) => `${i.clipId}:${i.status}`);
async function settle(/** @type {string} */ wanted) {
  for (let i = 0; i < 100 && (await statuses()).join() !== wanted; i++) await new Promise((r) => setTimeout(r, 50));
  assert.equal((await statuses()).join(), wanted);
}

/** @type {string[]} */ const rendered = [];
let failC2 = true;
/** @type {Promise<void> | null} */ let hold = null;
seam.prepareEdit = /** @type {any} */ (async (/** @type {string} */ _d, /** @type {any} */ request) => ({ request }));
seam.renderVideo = /** @type {any} */ (async (/** @type {string} */ d, /** @type {any} */ _edit, /** @type {any} */ options) => {
  rendered.push(options.outputDir.split("/").pop());
  if (hold) await hold;
  if (failC2 && options.outputDir.includes("/c2-")) throw Object.assign(new Error("ffmpeg falhou"), { code: "ffmpeg_failed" });
  const out = path.join(d, ...options.outputDir.split("/"));
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "final.mp4"), "video");
  return { output: `${options.outputDir}/final.mp4`, durationMs: 40000 };
});
seam.checkAfterRender = /** @type {any} */ (async () => ({ status: "ok", report: null, sheet: null, problems: [] }));

test("CP-04 retry: only the failed clip runs again, the finished ones are kept and the panel data has no snapshot", async () => {
  assert.equal((await post("clips/batch/retry", {})).status, 400, "no batch yet: nothing to retry");
  assert.equal((await post("clips/render", { rev: 7 })).status, 202);
  await settle("c1:done,c2:error,c3:done");
  const before = await getBatch();
  assert.equal(before.snapshot, undefined, "the approved snapshot stays on the server");
  assert.deepEqual(before.items.map((/** @type {any} */ i) => i.approved), [false, false, false]);
  assert.equal(before.items[1].code, "ffmpeg_failed");

  failC2 = false;
  rendered.length = 0;
  const res = await post("clips/batch/retry", {});
  assert.equal(res.status, 202);
  const started = await res.json();
  assert.equal(started.job.kind, "clips");
  assert.ok(["queued", "running"].includes(started.batch.items[1].status));
  await settle("c1:done,c2:done,c3:done");
  assert.deepEqual(rendered, ["c2-recorte-c2"], "c1 and c3 were not rendered again");
  const after = await getBatch();
  assert.equal(after.approvedRev, 7, "the approval of the list is the same");
  assert.equal(after.items[0].output, before.items[0].output);
});

test("CP-04 retry: nothing to retry, unknown ids, a finished clip and the origin guard are refused", async () => {
  const none = await post("clips/batch/retry", {});
  assert.equal(none.status, 400);
  assert.equal((await none.json()).code, "nothing_to_retry");
  const unknown = await post("clips/batch/retry", { clipIds: ["zzz"] });
  assert.equal(unknown.status, 400);
  assert.equal((await unknown.json()).code, "unknown_clip");
  assert.equal((await post("clips/batch/retry", { clipIds: "c1" })).status, 400);
  const finished = await post("clips/batch/retry", { clipIds: ["c1"] });
  assert.equal((await finished.json()).code, "nothing_to_retry", "a finished clip is not retried");
  assert.equal((await post("clips/batch/retry", {}, false)).status, 403, "same-origin guard");
});

test("CP-05 retry: cancelled clips run again with the given ids only, and a running video refuses", async () => {
  const file = path.join(dir, "trabalho", "lote.json");
  const doc = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const i of doc.items.slice(1)) Object.assign(i, { status: "cancelled", output: null, check: null, durationMs: null });
  fs.writeFileSync(file, JSON.stringify(doc));
  rendered.length = 0;
  /** @type {() => void} */ let release = () => {};
  hold = new Promise((r) => { release = () => r(undefined); });
  const res = await post("clips/batch/retry", { clipIds: ["c3"] });
  assert.equal(res.status, 202);
  const busy = await post("clips/batch/retry", {});
  assert.equal(busy.status, 409);
  assert.equal((await busy.json()).code, "video_busy");
  release();
  await settle("c1:done,c2:cancelled,c3:done");
  hold = null;
  assert.deepEqual(rendered, ["c3-recorte-c3"]);
});
