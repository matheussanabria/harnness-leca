// @ts-check
// EP-35.07: a clip longer than the limit of its destination is split into parts (no ffmpeg, no engine).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");

const { saveClips } = require("../ui/server/services/video-clips.service");
const batch = require("../ui/server/services/video-batch.service");
const { splitUnit } = require("../ui/server/services/video-platform-split.service");

const LIMITS = { durationMs: 900000 };
/** Words of 400 ms with a pause every 5 s; every 4th word ends a sentence, so cuts have somewhere natural to go. */
const words = Array.from({ length: 400 }, (_, i) => ({ text: i % 4 === 3 ? "fim." : "pal", startMs: 1000 + i * 1250, endMs: 1400 + i * 1250 }));
const item = (/** @type {any} */ over) => ({ id: "c1", origin: "manual", state: "accepted", startMs: 1000, endMs: 51000, target: "tiktok", title: "Moto", ...over });

/** A video folder with a transcription and one accepted clip; returns the plan. */
function planOf(/** @type {any} */ over, /** @type {boolean} */ transcribed = true) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness quebra "));
  try {
    fs.mkdirSync(path.join(dir, "trabalho"), { recursive: true });
    fs.mkdirSync(path.join(dir, "bruto"));
    fs.writeFileSync(path.join(dir, "bruto", "live.mp4"), "x");
    if (transcribed) fs.writeFileSync(path.join(dir, "trabalho", "transcricao.json"), JSON.stringify({ language: "pt", words }));
    saveClips(dir, { schema: "video-clips@1", source: "bruto/live.mp4", rev: 0, items: [item(over)] }, LIMITS);
    return batch.planBatch(dir, 1);
  } finally { removeDir(dir); }
}
const seconds = (/** @type {any} */ c) => (c.endMs - c.startMs) / 1000;
const wordEdges = new Set(words.flatMap((w) => [w.startMs, w.endMs]));

test("CP-01: a clip within the limit gives one output, the same as before", () => {
  const plan = planOf({ startMs: 1000, endMs: 51000 });
  assert.deepEqual(plan.clips, [{ id: "c1", title: "Moto", target: "tiktok", startMs: 1000, endMs: 51000 }]);
  assert.deepEqual(plan.leftOut, []);
});

test("CP-02: a clip over the limit becomes consecutive parts of at most 60 s that end at sentence ends", () => {
  const plan = planOf({ startMs: 1000, endMs: 171000 });
  assert.equal(plan.clips.length, 3);
  for (const c of plan.clips) assert.ok(seconds(c) <= 60 && seconds(c) >= 15, `${seconds(c)} s`);
  assert.equal(plan.clips[0].startMs, 1000);
  assert.equal(plan.clips[2].endMs, 171000);
  plan.clips.forEach((c, i) => { if (i < 2) { assert.ok(wordEdges.has(c.endMs)); assert.ok(c.endMs <= plan.clips[i + 1].startMs); } });
});

test("CP-03: each destination uses its own limit: Reels keeps one output, TikTok gets three", () => {
  const plan = planOf({ startMs: 1000, endMs: 171000, destinations: [{ target: "reels" }, { target: "tiktok" }], target: "reels" });
  assert.deepEqual(plan.clips.map((c) => c.target), ["reels", "tiktok", "tiktok", "tiktok"]);
  assert.equal(seconds(plan.clips[0]), 170);
});

test("CP-04: no part is below 15 s or above 60 s, also when the transcription is missing", () => {
  for (const transcribed of [true, false]) {
    const plan = planOf({ startMs: 1000, endMs: 126000 }, transcribed);
    assert.ok(plan.clips.length >= 3);
    for (const c of plan.clips) assert.ok(seconds(c) >= 15 && seconds(c) <= 60, `${transcribed}: ${seconds(c)} s`);
    assert.equal(plan.clips.reduce((n, c) => n + seconds(c), 0) > 100, true);
  }
});

test("CP-05: titles end in (parte N de M) and the ids keep the order of the folders", () => {
  const plan = planOf({ startMs: 1000, endMs: 171000 });
  assert.deepEqual(plan.clips.map((c) => c.title), ["Moto (parte 1 de 3)", "Moto (parte 2 de 3)", "Moto (parte 3 de 3)"]);
  const folders = plan.clips.map(batch.folderFor);
  assert.deepEqual(folders, [...folders].sort());
  assert.deepEqual(plan.clips.map((c) => c.parentId), ["c1", "c1", "c1"]);
});

test("CP-06: more than six parts gives six and flags what was left out", () => {
  const r = splitUnit({ id: "c1", title: "Moto", target: "tiktok", startMs: 1000, endMs: 481000 }, words);
  assert.equal(r.units.length, 6);
  assert.ok(r.leftOut >= 1);
  const plan = planOf({ startMs: 1000, endMs: 481000 });
  assert.deepEqual(plan.leftOut.map((l) => [l.clipId, l.target]), [["c1", "tiktok"]]);
});

test("CP-07: a horizontal destination is never split", () => {
  const plan = planOf({ startMs: 1000, endMs: 601000, target: "youtube" });
  assert.equal(plan.clips.length, 1);
  assert.equal(seconds(plan.clips[0]), 600);
});

test("CP-08: the plan answers part by part through the route and writes nothing", async () => {
  const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "harness quebra http "));
  process.env.HARNESS_ROOT = ROOT;
  delete process.env.HARNESS_PROJECTS_DIR;
  for (const d of ["projects/demo", "projects/_template", "global"]) fs.mkdirSync(path.join(ROOT, d), { recursive: true });
  const dir = path.join(ROOT, "projects", "demo", "video", "live");
  fs.mkdirSync(path.join(dir, "trabalho"), { recursive: true });
  fs.mkdirSync(path.join(dir, "bruto"), { recursive: true });
  fs.writeFileSync(path.join(dir, "bruto", "live.mp4"), "x");
  fs.writeFileSync(path.join(dir, "trabalho", "transcricao.json"), JSON.stringify({ language: "pt", words }));
  fs.writeFileSync(path.join(dir, "trabalho", "sonda.json"), JSON.stringify({ durationMs: 900000, source: "bruto/live.mp4" }));
  saveClips(dir, { schema: "video-clips@1", source: "bruto/live.mp4", rev: 0, items: [item({ startMs: 1000, endMs: 171000 })] }, LIMITS);
  const { createServer } = require("../ui/server");
  const server = createServer();
  await new Promise((r) => server.listen(0, "127.0.0.1", () => r(undefined)));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const res = await fetch(`${base}/api/project/demo/video/live/clips/plan`, { method: "POST", headers: { Origin: base, "Content-Type": "application/json" }, body: JSON.stringify({ rev: 1 }) });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.outputs.length, 3);
    assert.ok(body.outputs.every((/** @type {any} */ o) => o.durationMs <= 60000 && o.target === "tiktok"));
    assert.ok(!fs.existsSync(path.join(dir, "trabalho", "lote.json")), "nothing is written or rendered");
  } finally {
    server.closeAllConnections(); server.close(); await new Promise((r) => setTimeout(r, 250));
    require("../ui/server/db/connection").closeDb(); removeDir(ROOT);
  }
});
