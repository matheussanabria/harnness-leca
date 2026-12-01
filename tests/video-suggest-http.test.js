// @ts-check
// EP-28.03: the suggestion routes through the real HTTP server (probes and engine call replaced, no real model).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "harness sugestao http "));
process.env.HARNESS_ROOT = ROOT;
delete process.env.HARNESS_PROJECTS_DIR;
for (const d of ["projects/demo", "projects/_template", "global"]) fs.mkdirSync(path.join(ROOT, d), { recursive: true });
const { seam: controllerSeam } = require("../ui/server/controllers/video-suggest.controller");
const { seam: jobSeam } = require("../ui/server/services/video-suggest-job.service");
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
fs.writeFileSync(path.join(dir, "trabalho", "sonda.json"), JSON.stringify({ durationMs: 700000, source: "bruto/live.mp4" }));

const probes = (/** @type {boolean} */ claude) => ({ claudeAvailable: async () => claude, ollamaHealth: async () => ({ ok: true }), ollamaModels: async () => [{ name: "m1", sizeMb: 100 }] });
const post = (/** @type {any} */ body, /** @type {boolean} */ origin = true) =>
  fetch(`${base}/api/project/demo/video/live/suggest`, { method: "POST", headers: { ...(origin ? { Origin: base } : {}), "Content-Type": "application/json" }, body: JSON.stringify(body) });
const sent = { calls: 0 };
let release = () => {};
const gate = new Promise((r) => { release = () => r(undefined); });
jobSeam.callEngine = /** @type {any} */ (async () => { sent.calls++; await gate; return { text: JSON.stringify({ momentos: [{ inicio: 10, fim: 50, titulo: "T", gancho: "G", por_que_viraliza: "R", nota: 6 }] }) }; });
jobSeam.readReactions = /** @type {any} */ (async () => ({ markers: [] }));

test("CP-03: a remote engine without consent is refused with consent_required and nothing is sent", async () => {
  controllerSeam.probes = probes(true);
  for (const body of [{ engine: "claude", model: "haiku", count: 5 }, { engine: "claude", model: "haiku", count: 5, consent: false }]) {
    const res = await post(body);
    assert.equal(res.status, 400);
    assert.equal((await res.json()).code, "consent_required");
  }
  assert.equal(sent.calls, 0);
  assert.ok(!fs.existsSync(path.join(dir, "trabalho", "recortes.json")));
  assert.equal((await post({ engine: "claude", model: "haiku", count: 5, consent: true }, false)).status, 403, "same-origin guard");
});

test("CP-10: an engine that is not connected is refused with engine_unavailable", async () => {
  controllerSeam.probes = probes(false);
  const res = await post({ engine: "claude", model: "haiku", count: 5, consent: true });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).code, "engine_unavailable");
  const soon = await post({ engine: "gemini", model: "x", count: 5, consent: true });
  assert.equal(soon.status, 409);
  assert.equal(sent.calls, 0);
});

test("the engines and reactions routes answer, and the other refusals are modeled", async () => {
  controllerSeam.probes = probes(true);
  const list = await (await fetch(`${base}/api/video/suggest/engines`)).json();
  assert.equal(list.ok, true);
  assert.deepEqual(list.engines.map((/** @type {any} */ e) => e.id), ["ollama", "claude", "gemini", "codex", "opencode"]);
  const reactions = await fetch(`${base}/api/project/demo/video/live/reactions`);
  assert.equal(reactions.status, 404);
  assert.equal((await reactions.json()).code, "no_audio");
  assert.equal((await post({ engine: "ollama", model: "m1", count: 7 })).status, 400);
  assert.equal((await post({ engine: "ollama", model: "nope", count: 5 })).status, 400);
  const noText = await post({ engine: "ollama", model: "m1", count: 5 });
  assert.equal(noText.status, 404);
  assert.equal((await noText.json()).code, "no_transcription");
});

test("a local engine runs the job and the suggestions reach the clip list", async () => {
  controllerSeam.probes = probes(true);
  const words = Array.from({ length: 1400 }, (_, i) => ({ text: `p${i}`, startMs: i * 500, endMs: i * 500 + 400 }));
  fs.writeFileSync(path.join(dir, "trabalho", "transcricao.json"), JSON.stringify({ language: "pt", words }));
  const res = await post({ engine: "ollama", model: "m1", count: 5 });
  assert.equal(res.status, 202);
  const { job } = await res.json();
  assert.equal(job.kind, "suggest");
  assert.equal((await post({ engine: "ollama", model: "m1", count: 5 })).status, 409, "video_busy while it runs");
  release();
  let view = job;
  for (let i = 0; i < 100 && view.status !== "done" && view.status !== "error"; i++) {
    await new Promise((r) => setTimeout(r, 50));
    view = (await (await fetch(`${base}/api/project/demo/video-jobs/${job.id}`)).json()).job;
  }
  assert.equal(view.status, "done", JSON.stringify(view));
  assert.deepEqual([view.result.kept, view.result.leftOut], [1, 0]);
  const clips = (await (await fetch(`${base}/api/project/demo/video/live/clips`)).json()).clips;
  assert.equal(clips.items.length, 1);
  assert.equal(clips.items[0].suggestion.engine, "ollama");
});
