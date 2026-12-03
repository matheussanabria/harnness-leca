// @ts-check
"use strict";
// EP-30.19: the voice adapter with pluggable engines. Piper faber-medium is the default with SAPI as fallback; Piper and Kokoro report `voice_unavailable`
// when the Python environment or a model is missing. The real-engine test is skipped where Piper is not installed.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { createVoice, SAPI_VOICE } = require("../ui/server/services/video-voice.service");
const { availability, pythonPath, modelsDir } = require("../ui/server/services/video-voice-engines/python-engine");

/** @param {string[]} present files that exist */
const fakeEnv = (present, env = {}) => ({ env: { LOCALAPPDATA: "C:\L", ...env }, platform: "win32", home: "C:\H", exists: (/** @type {string} */ p) => present.includes(p) });

test("CP-01 without any extra engine the default voice is sapi, with the same cache key", () => {
  const v = createVoice({ env: fakeEnv([]) });
  assert.strictEqual(v.id, `sapi:${SAPI_VOICE}`);
  assert.strictEqual(v.fellBackFrom, "piper:faber-medium");
  assert.strictEqual(createVoice({ engine: "sapi" }).id, `sapi:${SAPI_VOICE}`);
  assert.strictEqual(createVoice({ ssml: true }).id, `sapi:${SAPI_VOICE}+ssml`);
});

test("CP-34: with Piper and ffmpeg installed the default voice is piper faber-medium", () => {
  const e = fakeEnv([]);
  const env = fakeEnv([pythonPath(e), path.join(modelsDir(e), "piper", "pt_BR-faber-medium.onnx")]);
  assert.strictEqual(createVoice({ env, ffmpeg: "ffmpeg" }).id, "piper:faber-medium");
  assert.strictEqual(createVoice({ env, ffmpeg: "ffmpeg", ssml: true }).id, `sapi:${SAPI_VOICE}+ssml`);
});

test("CP-35: without ffmpeg the default voice is sapi, with the reason", () => {
  const e = fakeEnv([]);
  const env = fakeEnv([pythonPath(e), path.join(modelsDir(e), "piper", "pt_BR-faber-medium.onnx")]);
  const v = createVoice({ env, ffmpeg: null });
  assert.strictEqual(v.id, `sapi:${SAPI_VOICE}`);
  assert.match(String(v.fallbackReason), /ffmpeg/);
});

test("the cache key changes with engine and voice", () => {
  assert.strictEqual(createVoice({ engine: "piper" }).id, "piper:faber-medium");
  assert.strictEqual(createVoice({ engine: "piper", voice: "jeff-medium" }).id, "piper:jeff-medium");
  assert.strictEqual(createVoice({ engine: "kokoro", voice: "pm_alex" }).id, "kokoro:pm_alex");
});

test("an unknown engine fails with voice_unavailable", () => {
  assert.throws(() => createVoice({ engine: /** @type {any} */ ("nope") }), (/** @type {any} */ e) => e.code === "voice_unavailable");
});

test("CP-02 missing environment or model is voice_unavailable, never a crash", async () => {
  const none = createVoice({ engine: "piper", fallback: false, env: fakeEnv([]), ffmpeg: "ffmpeg" });
  await assert.rejects(none.speak("oi", "x.wav"), (/** @type {any} */ e) => e.code === "voice_unavailable" && /Python environment/.test(e.message));
  const py = pythonPath(fakeEnv([]));
  const noModel = createVoice({ engine: "kokoro", fallback: false, env: fakeEnv([py]), ffmpeg: "ffmpeg" });
  await assert.rejects(noModel.speak("oi", "x.wav"), (/** @type {any} */ e) => e.code === "voice_unavailable" && /model file/.test(e.message));
  assert.strictEqual(availability("piper", "ghost", fakeEnv([])).ok, false);
});

test("HARNESS_VOICE_PY and HARNESS_VOICE_DIR override the default locations", () => {
  const e = fakeEnv([], { HARNESS_VOICE_PY: "D:\py.exe", HARNESS_VOICE_DIR: "D:\v" });
  assert.strictEqual(pythonPath(e), "D:\py.exe");
  assert.strictEqual(modelsDir(e), "D:\v");
});

test("an available engine runs the runner with the text in the environment, then converts to 16 kHz mono", async () => {
  const e = fakeEnv([]);
  const present = [pythonPath(e), path.join(modelsDir(e), "piper", "pt_BR-faber-medium.onnx")];
  const calls = /** @type {{ file: string, args: string[], env: any }[]} */ ([]);
  const run = /** @type {any} */ ((/** @type {string} */ file, /** @type {string[]} */ args, /** @type {any} */ opts, /** @type {Function} */ cb) => { calls.push({ file, args, env: opts.env }); cb(null); });
  const voice = createVoice({ engine: "piper", fallback: false, env: fakeEnv(present), run, ffmpeg: "ffmpeg-bin" });
  await voice.speak("ola mundo", "out.wav");
  assert.strictEqual(calls.length, 2);
  assert.ok(calls[0].args.includes("-I") && calls[0].args.includes("piper") && !calls[0].args.includes("ola mundo"));
  assert.strictEqual(calls[0].env.HARNESS_TTS_TEXT, "ola mundo");
  assert.strictEqual(calls[1].file, "ffmpeg-bin");
  assert.ok(calls[1].args.includes("16000"));
});

test("a failing process becomes voice_failed", async () => {
  const e = fakeEnv([]);
  const present = [pythonPath(e), path.join(modelsDir(e), "piper", "pt_BR-faber-medium.onnx")];
  const run = /** @type {any} */ ((/** @type {any} */ _f, /** @type {any} */ _a, /** @type {any} */ _o, /** @type {Function} */ cb) => cb(new Error("boom")));
  await assert.rejects(createVoice({ engine: "piper", fallback: false, env: fakeEnv(present), run, ffmpeg: "ffmpeg" }).speak("oi", "x.wav"), (/** @type {any} */ x) => x.code === "voice_failed");
});

test("missing engine falls back to SAPI by default, with the reason, and its id is the SAPI cache key", () => {
  const v = createVoice({ engine: "piper", voice: "jeff-medium", env: fakeEnv([]) });
  assert.strictEqual(v.id, `sapi:${SAPI_VOICE}`);
  assert.strictEqual(v.fellBackFrom, "piper:jeff-medium");
  assert.match(String(v.fallbackReason), /Python environment/);
  assert.strictEqual(createVoice({ engine: "kokoro", env: fakeEnv([]), fallback: false }).id, "kokoro:pf_dora");
});

test("an unknown voice name is refused, not silently replaced", () => {
  assert.throws(() => createVoice({ engine: "piper", voice: "../../x", env: fakeEnv([]) }), (/** @type {any} */ e) => e.code === "voice_unavailable");
});

test("invalid text is refused before any process starts", async () => {
  let started = 0;
  const e = fakeEnv([]);
  const present = [pythonPath(e), path.join(modelsDir(e), "piper", "pt_BR-faber-medium.onnx")];
  const run = /** @type {any} */ (() => { started += 1; });
  const v = createVoice({ engine: "piper", env: fakeEnv(present), run, ffmpeg: "ffmpeg" });
  for (const bad of ["", "   ", "a".repeat(601), /** @type {any} */ (null)]) await assert.rejects(v.speak(bad, "x.wav"), (/** @type {any} */ x) => x.code === "text_invalid");
  assert.strictEqual(started, 0);
});

test("the text never appears in an argument list, and the temporary file is removed on success and on failure", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "voice-unit-"));
  try {
    const e = fakeEnv([]);
    const present = [pythonPath(e), path.join(modelsDir(e), "piper", "pt_BR-faber-medium.onnx")];
    const out = path.join(dir, "o.wav");
    const seen = /** @type {string[][]} */ ([]);
    const make = (/** @type {boolean} */ failFfmpeg) => /** @type {any} */ ((/** @type {string} */ file, /** @type {string[]} */ args, /** @type {any} */ _o, /** @type {Function} */ cb) => {
      seen.push(args);
      if (file === "ffm") { if (failFfmpeg) { fs.writeFileSync(out, "partial"); return cb(new Error("ffmpeg died")); } fs.writeFileSync(out, "ok"); return cb(null); }
      fs.writeFileSync(args[args.length - 1], "raw"); cb(null);
    });
    await createVoice({ engine: "piper", env: fakeEnv(present), run: make(false), ffmpeg: "ffm" }).speak("segredo; rm -rf /", out);
    assert.deepStrictEqual(fs.readdirSync(dir), ["o.wav"]);
    await assert.rejects(createVoice({ engine: "piper", env: fakeEnv(present), run: make(true), ffmpeg: "ffm" }).speak("segredo", out), (/** @type {any} */ x) => x.code === "voice_failed");
    assert.deepStrictEqual(fs.readdirSync(dir), []);
    assert.ok(seen.every((a) => a.every((x) => !x.includes("segredo"))));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("a missing ffmpeg is voice_unavailable", async () => {
  const e = fakeEnv([]);
  const present = [pythonPath(e), path.join(modelsDir(e), "piper", "pt_BR-faber-medium.onnx")];
  await assert.rejects(createVoice({ engine: "piper", env: fakeEnv(present), ffmpeg: null }).speak("oi", "x.wav"), (/** @type {any} */ x) => x.code === "voice_unavailable" && /ffmpeg/.test(x.message));
});

const real = availability("piper", "faber-medium");
test("the real Piper voice writes a 16 kHz mono wav", { skip: !real.ok && `Piper not installed (${real.problem})` }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "voice-"));
  try {
    const out = path.join(dir, "o.wav");
    await createVoice({ engine: "piper" }).speak("Olá, tudo bem?", out);
    const head = fs.readFileSync(out);
    assert.strictEqual(head.toString("ascii", 0, 4), "RIFF");
    assert.strictEqual(head.readUInt32LE(24), 16000);
    assert.strictEqual(head.readUInt16LE(22), 1);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
