// @ts-check
// EP-28.03: engines list, what leaves the machine, selection, writing into the clip list and the time limit. No real model is called.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");
const { listEngines } = require("../ui/server/services/video-suggest-engines.service");
const { callEngine } = require("../ui/server/services/video-suggest-call.service");
const { selectClips } = require("../ui/server/services/video-suggest-select.service");
const { runSuggestJob, seam } = require("../ui/server/services/video-suggest-job.service");

const realCall = seam.callEngine;
const realReactions = seam.readReactions;
test.afterEach(() => { seam.callEngine = realCall; seam.readReactions = realReactions; });

/** A video folder with `seconds` of words (one word every 0.5 s) and optionally a saved clip list. @param {any} [clips] */
function makeDir(seconds = 700, clips) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness sugestao "));
  fs.mkdirSync(path.join(dir, "trabalho"));
  const words = Array.from({ length: seconds * 2 }, (_, i) => ({ text: `p${i}`, startMs: i * 500, endMs: i * 500 + 400 }));
  fs.writeFileSync(path.join(dir, "trabalho", "transcricao.json"), JSON.stringify({ language: "pt", words }));
  if (clips) fs.writeFileSync(path.join(dir, "trabalho", "recortes.json"), JSON.stringify(clips));
  return { dir, words };
}
const request = (/** @type {any} */ over = {}) => ({ engine: "claude", model: "haiku", count: 5, target: "reels", source: "bruto/live.mp4", durationMs: 700000, ...over });
const ctx = () => ({ signal: new AbortController().signal, onProgress: (/** @type {any} */ p) => { steps.push(p.step); } });
/** @type {string[]} */ let steps = [];
const answer = (/** @type {any[]} */ momentos) => ({ text: JSON.stringify({ momentos }) });
const moment = (/** @type {number} */ inicio, /** @type {number} */ fim, /** @type {number} */ nota, titulo = "Titulo") => ({ inicio, fim, titulo, gancho: "Olha isso", por_que_viraliza: "Surpresa", nota });
const readList = (/** @type {string} */ dir) => JSON.parse(fs.readFileSync(path.join(dir, "trabalho", "recortes.json"), "utf8"));

test("CP-02: the engines list tells local from remote, lists the installed Ollama models and the coming ones cannot be chosen", async () => {
  const engines = await listEngines({
    claudeAvailable: async () => true, ollamaHealth: async () => ({ ok: true }),
    ollamaModels: async () => [{ name: "qwen3.5:4b", sizeMb: 3170 }, { name: "llama3:8b", sizeMb: 4700 }],
  });
  assert.deepEqual(engines.map((e) => `${e.id}:${e.where}`), ["ollama:local", "claude:remote", "gemini:remote", "codex:remote", "opencode:remote"]);
  const [ollama, claude, ...soon] = engines;
  assert.deepEqual(ollama.models.map((m) => m.id), ["qwen3.5:4b", "llama3:8b"]);
  assert.equal(ollama.available, true);
  assert.deepEqual(claude.models.map((m) => m.id), ["haiku", "sonnet"]);
  assert.equal(claude.available, true);
  assert.ok(engines.every((e) => e.readsImages === false));
  for (const e of soon) assert.deepEqual([e.soon, e.available, e.models.length], [true, false, 0]);

  const off = await listEngines({ claudeAvailable: async () => false, ollamaHealth: async () => ({ ok: false }), ollamaModels: async () => { throw new Error("down"); } });
  assert.deepEqual(off.slice(0, 2).map((e) => [e.available, typeof e.reason]), [[false, "string"], [false, "string"]]);
  assert.deepEqual(off[0].models, []);
});

test("CP-04: only text with times leaves the machine: no audio, video, image or file path", async () => {
  const { dir } = makeDir();
  try {
    /** @type {any[]} */ const sent = [];
    seam.readReactions = /** @type {any} */ (async () => ({ markers: [{ atMs: 120000, strength: "forte", kind: "grito" }, { atMs: 130000, strength: "media", kind: "volume" }] }));
    seam.callEngine = (input, opts) => realCall(input, { ...opts, runner: async (payload) => { sent.push(payload); return { text: '{"momentos":[]}' }; } });
    await runSuggestJob({ spec: { dir, request: request() } }, ctx());
    assert.equal(sent.length, 2, "700 s make two chunks of 10 min");
    for (const payload of sent) {
      assert.deepEqual(Object.keys(payload).sort(), ["engine", "model", "prompt"]);
      assert.equal(typeof payload.prompt, "string");
      assert.match(payload.prompt, /\[\d+\] p\d+/, "lines carry their second");
      assert.doesNotMatch(payload.prompt, /\.(wav|mp4|mov|mkv|webm|png|jpe?g)\b|base64|data:image|trabalho|bruto/i);
      assert.ok(!payload.prompt.includes(dir) && !payload.prompt.includes(path.basename(dir)), "no folder path");
    }
    assert.match(sent[0].prompt, /\[REACAO forte, segundo 120 \(00:02:00\), timbre de grito/);
    assert.doesNotMatch(sent[0].prompt, /segundo 130/, "weak reactions are not sent");
  } finally { removeDir(dir); }
});

test("CP-05: valid candidates become pending suggested clips with reason, hook and score", async () => {
  const { dir } = makeDir();
  try {
    seam.readReactions = /** @type {any} */ (async () => ({ markers: [] }));
    seam.callEngine = (input, opts) => realCall(input, { ...opts, runner: async ({ prompt }) => answer(prompt.includes("do segundo 0 ao") ? [moment(10, 50, 6, "Helicoptero cai"), moment(200, 260, 2)] : []) });
    steps = [];
    const result = await runSuggestJob({ spec: { dir, request: request({ engine: "claude", model: "haiku" }) } }, ctx());
    assert.deepEqual(result, { kept: 1, leftOut: 1 });
    assert.deepEqual(steps.slice(0, 2), ["trecho 1 de 2", "trecho 2 de 2"]);
    const doc = readList(dir);
    assert.equal(doc.rev, 1);
    assert.equal(doc.source, "bruto/live.mp4");
    assert.equal(doc.items.length, 1);
    const [item] = doc.items;
    assert.deepEqual([item.origin, item.state, item.target, item.title], ["suggested", "pending", "reels", "Helicoptero cai"]);
    assert.deepEqual(item.suggestion, { title: "Helicoptero cai", hook: "Olha isso", reason: "Surpresa", score: 6, engine: "claude", model: "haiku", proposedStartMs: item.startMs, proposedEndMs: item.endMs, titleCheck: "revisar" }); // the title name is not in the fake speech (EP-35.04) // EP-35.05: the proposed span is what the engine asked for
    assert.equal(item.startMs, 10000);
    assert.equal(item.endMs, 49900);
  } finally { removeDir(dir); }
});

test("CP-06: windows end up between 20 s and 3 min, snapped to words and without overlap", () => {
  const words = Array.from({ length: 1600 }, (_, i) => ({ startMs: i * 500, endMs: i * 500 + 400 }));
  const cand = (/** @type {number} */ s, /** @type {number} */ e, /** @type {number} */ score) => ({ startMs: s, endMs: e, score, title: "", hook: "", reason: "" });
  const { clips } = selectClips([cand(100130, 105000, 5), cand(200000, 440000, 5), cand(600000, 650000, 4), cand(640200, 700000, 7)], { durationMs: 800000, words, count: 10 });
  assert.equal(clips.length, 3, "the lower of the two overlapping ones is dropped");
  assert.equal(clips[0].score, 7, "best first");
  const starts = new Set(words.map((w) => w.startMs)), ends = new Set(words.map((w) => w.endMs));
  for (const c of clips) {
    assert.ok(c.endMs - c.startMs >= 20000 && c.endMs - c.startMs <= 180000, `length ${c.endMs - c.startMs}`);
    assert.ok(starts.has(c.startMs) && ends.has(c.endMs), "edges on word edges");
  }
  const sorted = [...clips].sort((a, b) => a.startMs - b.startMs);
  for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i - 1].endMs <= sorted[i].startMs, "no overlap");
  assert.equal(selectClips(Array.from({ length: 8 }, (_, i) => cand(i * 100000, i * 100000 + 30000, 5)), { durationMs: 800000, words, count: 5 }).clips.length, 5, "up to count");
});

test("CP-07: candidates below the minimum score are left out and counted", () => {
  const words = Array.from({ length: 800 }, (_, i) => ({ startMs: i * 500, endMs: i * 500 + 400 }));
  const cand = (/** @type {number} */ s, /** @type {number} */ score) => ({ startMs: s, endMs: s + 30000, score, title: "", hook: "", reason: "" });
  const r = selectClips([cand(0, 2), cand(60000, 2.9), cand(120000, 3), cand(180000, 8)], { durationMs: 400000, words, count: 5 });
  assert.deepEqual(r.clips.map((c) => c.score), [8, 3]);
  assert.equal(r.leftOut, 2);
  assert.equal(selectClips([cand(0, 2)], { durationMs: 400000, words, count: 5, minScore: 1 }).leftOut, 0, "the minimum is a parameter");
});

test("CP-08: a new round replaces only the pending suggested clips", async () => {
  const sg = { hook: "h", reason: "r", score: 5, engine: "claude", model: "haiku" };
  const item = (/** @type {string} */ id, /** @type {string} */ origin, /** @type {string} */ state, /** @type {number} */ s, extra = {}) =>
    ({ id, origin, state, startMs: s, endMs: s + 30000, target: "reels", title: id, ...extra });
  const before = [item("acc", "suggested", "accepted", 0, { suggestion: sg }), item("old", "suggested", "pending", 100000, { suggestion: sg }), item("man", "manual", "pending", 200000), item("man2", "manual", "accepted", 300000)];
  const { dir } = makeDir(700, { schema: "video-clips@1", source: "bruto/live.mp4", rev: 4, items: before });
  try {
    seam.readReactions = /** @type {any} */ (async () => ({ markers: [] }));
    seam.callEngine = (input, opts) => realCall(input, { ...opts, runner: async ({ prompt }) => answer(prompt.includes("do segundo 0 ao") ? [moment(400, 440, 7)] : []) });
    assert.deepEqual(await runSuggestJob({ spec: { dir, request: request() } }, ctx()), { kept: 1, leftOut: 0 });
    const doc = readList(dir);
    assert.equal(doc.rev, 5);
    assert.deepEqual(doc.items.slice(0, 3), [before[0], before[2], before[3]], "accepted and manual clips stay exactly as they were");
    assert.equal(doc.items.length, 4);
    assert.ok(!doc.items.some((/** @type {any} */ i) => i.id === "old"), "the old pending suggestion is gone");
    assert.deepEqual([doc.items[3].origin, doc.items[3].state, doc.items[3].startMs], ["suggested", "pending", 400000]);
  } finally { removeDir(dir); }
});

test("CP-09: an engine that does not answer in time ends the job with engine_timeout and writes nothing", async () => {
  const never = () => new Promise(() => {}); // ignores the signal too
  await assert.rejects(() => callEngine({ engine: "claude", model: "haiku", prompt: "x" }, { timeoutMs: 40, runner: never }), (/** @type {any} */ e) => e.code === "engine_timeout");
  const { dir } = makeDir();
  try {
    seam.readReactions = /** @type {any} */ (async () => ({ markers: [] }));
    seam.callEngine = (input, opts) => realCall(input, { ...opts, timeoutMs: 40, runner: never });
    await assert.rejects(() => runSuggestJob({ spec: { dir, request: request() } }, ctx()), (/** @type {any} */ e) => e.code === "engine_timeout");
    assert.ok(!fs.existsSync(path.join(dir, "trabalho", "recortes.json")), "no list was written");
    const ctl = new AbortController(); ctl.abort();
    await assert.rejects(() => callEngine({ engine: "claude", model: "haiku", prompt: "x" }, { signal: ctl.signal, runner: never }), (/** @type {any} */ e) => e.code === "cancelled");
  } finally { removeDir(dir); }
});
