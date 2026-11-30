// @ts-check
// EP-27.11: video panel endpoints through the real HTTP server.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "harness painel "));
process.env.HARNESS_ROOT = ROOT;
delete process.env.HARNESS_PROJECTS_DIR;
for (const d of ["projects/demo", "projects/_template", "global"]) fs.mkdirSync(path.join(ROOT, d), { recursive: true });
const { createServer } = require("../ui/server");
const { hashFile } = require("../ui/server/services/video-check.service");

let server; let base = "";
test.before(async () => {
  server = createServer();
  await new Promise((r) => server.listen(0, "127.0.0.1", () => r(undefined)));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => { server.closeAllConnections(); server.close(); await new Promise((r) => setTimeout(r, 250)); require("../ui/server/db/connection").closeDb(); removeDir(ROOT); });

const J = { "Content-Type": "application/json" };
const call = (/** @type {string} */ m, /** @type {string} */ p, /** @type {any} */ b, /** @type {Record<string,string>} */ h = {}) =>
  fetch(base + p, { method: m, headers: { Origin: base, ...(b ? J : {}), ...h }, body: b ? JSON.stringify(b) : undefined });
const vdir = (/** @type {string} */ id) => path.join(ROOT, "projects", "demo", "video", id);
const put = (/** @type {string} */ id, /** @type {string} */ rel, /** @type {string | object} */ data) => {
  const f = path.join(vdir(id), ...rel.split("/")); fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, typeof data === "string" ? data : JSON.stringify(data));
};

test("CP-01: the list and the state follow the files of the pipeline", async () => {
  assert.deepEqual((await (await call("GET", "/api/project/demo/videos")).json()).videos, []);
  put("a", "bruto/a.mp4", "x");
  const step = async () => (await (await call("GET", "/api/project/demo/video/a/state")).json()).state.step;
  assert.equal(await step(), "transcribe");
  assert.deepEqual((await (await call("GET", "/api/project/demo/video/a/state")).json()).state.sources, ["bruto/a.mp4"]);
  put("a", "trabalho/transcricao.json", { source: "bruto/a.mp4", language: "pt", words: [{ text: "ola", startMs: 0, endMs: 100 }] });
  assert.equal(await step(), "edit");
  const dur = async () => (await (await call("GET", "/api/project/demo/video/a/state")).json()).state.sourceDurationMs;
  assert.equal(await dur(), null);
  put("a", "trabalho/sonda.json", { durationMs: 7200000 });
  assert.equal(await dur(), 7200000);
  put("a", "saida/final.mp4", "video");
  assert.equal(await step(), "review");
  assert.deepEqual((await (await call("GET", "/api/project/demo/videos")).json()).videos, ["a"]);
  assert.equal((await call("GET", "/api/project/nada/videos")).status, 404);
});

test("CP-02: word text can be corrected, times and bad input are protected", async () => {
  const fix = async (/** @type {any} */ changes) => call("POST", "/api/project/demo/video/a/words", { changes });
  assert.equal((await fix([{ index: 0, text: "  Olá<b> " }])).status, 200);
  assert.equal((await (await call("GET", "/api/project/demo/video/a/words")).json()).words[0].text, "Oláb", "markup characters are removed");
  for (const bad of [[{ index: 5, text: "x" }], [{ index: 0, text: "  " }], [], [{ index: 0 }]]) assert.equal((await fix(bad)).status, 400);
  const words = (await (await call("GET", "/api/project/demo/video/a/words")).json()).words;
  assert.deepEqual([words[0].startMs, words[0].endMs], [0, 100]);
  assert.equal((await call("POST", "/api/project/demo/video/a/words", { changes: [] }, { Origin: "http://evil.test" })).status, 403);
});

test("CP-03: jobs of the panel are validated before they are queued", async () => {
  const start = async (/** @type {any} */ b) => (await call("POST", "/api/project/demo/video/a/jobs", b)).status;
  assert.equal(await start({ kind: "render", source: "bruto/a.mp4" }), 400);
  assert.equal(await start({ kind: "cuts" }), 400);
  assert.equal(await start({ kind: "cuts", source: "bruto/nao.mp4" }), 404);
  assert.equal(await start({ kind: "cuts", source: "../../x.mp4" }), 400);
  assert.equal(await start({ kind: "cuts", source: "bruto" }), 400);
  assert.equal(await start({ kind: "cuts", source: "saida/final.mp4" }), 400);
  assert.equal(await start({ kind: "cuts", source: "bruto/a.mp4", minPauseMs: "abc" }), 400);
  assert.equal(await start({ kind: "cuts", source: "bruto/a.mp4", extra: 1 }), 400);
  const nul = await fetch(base + "/api/project/demo/video/a/words", { method: "POST", headers: { Origin: base, ...J }, body: "null" });
  assert.equal(nul.status, 400);
});

test("CP-04: approval needs the watched confirmation, a checked file and a fresh hash", async () => {
  const ok = (/** @type {any} */ b) => call("POST", "/api/project/demo/video/a/approve", b);
  assert.equal((await ok({ output: "saida/final.mp4" })).status, 400);
  const body = { output: "saida/final.mp4", watched: true };
  assert.equal((await (await ok(body)).json()).code, "not_checked");
  const file = path.join(vdir("a"), "saida", "final.mp4");
  put("a", "saida/conferencia.json", { output: "saida/final.mp4", sha256: hashFile(file), status: "attention" });
  assert.equal((await ok(body)).status, 200);
  assert.equal((await (await call("GET", "/api/project/demo/video/a/state")).json()).state.approved, true);
  assert.equal((await (await call("GET", "/api/project/demo/video/a/state")).json()).state.check.status, "attention");
  fs.writeFileSync(file, "outro");
  assert.equal((await (await call("GET", "/api/project/demo/video/a/state")).json()).state.check, null, "a check of another file is not shown");
  assert.equal((await (await call("GET", "/api/project/demo/video/a/state")).json()).state.approved, false);
});

test("CP-05: words cannot be corrected while a job of that video is running", async () => {
  const { queue } = require("../ui/server/controllers/video.controller");
  const real = queue.busyWith;
  queue.busyWith = () => true;
  try {
    const r = await call("POST", "/api/project/demo/video/a/words", { changes: [{ index: 0, text: "x" }] });
    assert.deepEqual([r.status, (await r.json()).code], [409, "video_busy"]);
    assert.equal((await call("POST", "/api/project/demo/video/a/jobs", { kind: "cuts", source: "bruto/a.mp4" })).status, 409);
  } finally {
    queue.busyWith = real;
  }
});

test("CP-06: a recording can be played back with ranges, and only from bruto", async () => {
  put("s", "bruto/Minha gravação.mp4", "0123456789");
  const url = (/** @type {string} */ n) => `/api/project/demo/video/s/source/${encodeURIComponent(n)}`;
  const part = await call("GET", url("Minha gravação.mp4"), undefined, { Range: "bytes=2-4" });
  assert.deepEqual([part.status, part.headers.get("content-type"), part.headers.get("content-disposition"), await part.text()], [206, "video/mp4", null, "234"]);
  put("s", "saida/final.mp4", "x");
  for (const bad of ["..%2Fsaida%2Ffinal.mp4", "x.txt", "%2e%2e"]) assert.equal((await call("GET", `/api/project/demo/video/s/source/${bad}`)).status, 404, bad);
});
