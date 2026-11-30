// @ts-check
// EP-28.04: the clip list of a video, through the real HTTP server.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "harness recortes "));
process.env.HARNESS_ROOT = ROOT;
delete process.env.HARNESS_PROJECTS_DIR;
for (const d of ["projects/demo", "projects/_template", "global"]) fs.mkdirSync(path.join(ROOT, d), { recursive: true });
const { createServer } = require("../ui/server");

let server; let base = "";
test.before(async () => {
  server = createServer();
  await new Promise((r) => server.listen(0, "127.0.0.1", () => r(undefined)));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => { server.closeAllConnections(); server.close(); await new Promise((r) => setTimeout(r, 250)); require("../ui/server/db/connection").closeDb(); removeDir(ROOT); });

const dir = path.join(ROOT, "projects", "demo", "video", "a");
fs.mkdirSync(path.join(dir, "trabalho"), { recursive: true });
fs.writeFileSync(path.join(dir, "trabalho", "sonda.json"), JSON.stringify({ durationMs: 600000, source: "bruto/a.mp4" }));
const FILE = path.join(dir, "trabalho", "recortes.json");
const ROUTE = "/api/project/demo/video/a/clips";

const call = (/** @type {string} */ m, /** @type {any} */ b) =>
  fetch(base + ROUTE, { method: m, headers: { Origin: base, ...(b ? { "Content-Type": "application/json" } : {}) }, body: b ? JSON.stringify(b) : undefined });
const clip = (/** @type {any} */ over = {}) => ({ id: "c1", origin: "manual", state: "accepted", startMs: 1000, endMs: 31000, target: "reels", title: "Jogada", ...over });
const doc = (/** @type {number} */ rev, /** @type {any[]} */ items, /** @type {any} */ extra = {}) => ({ schema: "video-clips@1", source: "bruto/a.mp4", rev, items, ...extra });

test("CP-06: the list survives a reload and an old rev is refused with stale_clips", async () => {
  const empty = await (await call("GET")).json();
  assert.deepEqual(empty.clips, { schema: "video-clips@1", source: null, rev: 0, items: [] });
  const saved = await call("POST", doc(0, [clip(), clip({ id: "c2", origin: "suggested", state: "pending", target: "youtube" })]));
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).clips.rev, 1);
  const again = (await (await call("GET")).json()).clips;
  assert.equal(again.rev, 1);
  assert.deepEqual(again.items.map((/** @type {any} */ c) => c.id), ["c1", "c2"]);
  const stale = await call("POST", doc(0, [clip({ title: "Outra" })]));
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).code, "stale_clips");
  assert.equal((await (await call("GET")).json()).clips.items.length, 2, "the refused save changed nothing");
  assert.equal((await call("POST", doc(1, [clip({ title: "Nova" })]))).status, 200);
  const evil = await fetch(base + ROUTE, { method: "POST", headers: { Origin: "http://evil.test", "Content-Type": "application/json" }, body: JSON.stringify(doc(2, [])) });
  assert.equal(evil.status, 403);
  assert.deepEqual(fs.readdirSync(path.join(dir, "trabalho")).filter((n) => n.endsWith(".tmp")), [], "no temp file is left");
});

test("CP-07: an invalid clip is refused with the reason and nothing is written", async () => {
  const before = fs.readFileSync(FILE, "utf8");
  const rev = JSON.parse(before).rev;
  const bad = [
    clip({ endMs: 600001 }), clip({ startMs: 5000, endMs: 5000 }), clip({ startMs: 9000, endMs: 4000 }), clip({ target: "vimeo" }),
    clip({ startMs: -1 }), clip({ startMs: 1.5 }), clip({ origin: "robot" }), clip({ state: "done" }), clip({ id: "../x" }),
    clip({ title: "x".repeat(121) }), clip({ title: 7 }), clip({ extra: 1 }),
  ];
  for (const item of bad) {
    const res = await call("POST", doc(rev, [item]));
    assert.equal(res.status, 400, JSON.stringify(item));
    assert.equal((await res.json()).code, "invalid_clip");
  }
  assert.equal((await call("POST", doc(rev, [clip(), clip()]))).status, 400, "repeated id");
  assert.equal((await call("POST", doc(rev, Array.from({ length: 201 }, (_, i) => clip({ id: `c${i}` }))))).status, 400, "more than 200");
  assert.equal((await call("POST", doc(rev, [clip()], { surprise: true }))).status, 400, "unknown key of the list");
  assert.equal(fs.readFileSync(FILE, "utf8"), before, "nothing was written");
  const edge = await call("POST", doc(rev, [clip({ title: "x".repeat(120) }), clip({ id: "c9", endMs: 600000 })]));
  assert.equal(edge.status, 200, "the limits themselves are valid");
});
