// @ts-check
// EP-27.04: transcription with word timing (ADR-021).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { normalizeWords, toSrt, srtTime } = require("../ui/server/services/video-transcribe-words.service");
const { createWorkerEngine, resolveLocalEngine, parseWorkerLine, EngineError, WORKER_SCRIPT } = require("../ui/server/services/video-transcribe-engine.service");
const { transcribeVideo, extractAudio, TranscribeError } = require("../ui/server/services/video-transcribe.service");
const { validateCaptions } = require("../ui/server/services/video-schema-captions");
const { resolveBinary, resolveWhisper } = require("../tools/lib/video/binaries");

/** @param {string} prefix */
const tmp = (prefix) => fs.mkdtempSync(path.join(os.tmpdir(), prefix));
/** @param {string} dir */
const clean = (dir) => fs.rmSync(dir, { recursive: true, force: true });
/** @param {string} code */
const withCode = (code) => (/** @type {any} */ e) => e.code === code;

/** A video folder with one raw file, in a path with space and accent. */
function videoFolder() {
  const base = tmp("vídeo fala ");
  const dir = path.join(base, "reunião 01");
  fs.mkdirSync(path.join(dir, "bruto"), { recursive: true });
  fs.writeFileSync(path.join(dir, "bruto", "gravacao.mp4"), "x");
  return { base, dir };
}

/** Fake ffmpeg: writes the output file named by the last argument. @param {string[][]} [calls] */
function fakeFfmpeg(calls = []) {
  return async (/** @type {string} */ file, /** @type {string[]} */ args) => {
    calls.push([file, ...args]);
    fs.writeFileSync(args[args.length - 1], "wav");
    return { code: 0, stdout: "", stderr: "", timedOut: false };
  };
}

/** Fake probe (EP-28.07): the real one needs ffprobe; transcription only reads the duration. */
const fakeProbe = async () => ({ probe: { durationMs: 60000 } });

const segment = (/** @type {number} */ start, /** @type {string[]} */ texts) => ({
  type: "segment", start, end: start + texts.length,
  words: texts.map((text, i) => ({ text, start: start + i, end: start + i + 0.5 })),
});

/** @param {(opts: any) => Promise<void> | void} body @param {boolean} [remote] */
const fakeEngine = (body, remote = false) => ({ name: "fake", remote, run: async (/** @type {any} */ opts) => body(opts) });

test("CP-01: engine words become clean, ordered words in integer milliseconds that captions@1 accepts", () => {
  const words = normalizeWords([
    { text: " segundo ", start: 1.0004, end: 1.5 },
    { text: "<b>primeiro</b>", start: 0.1, end: 0.4 },
    { text: "   ", start: 2, end: 3 },
    { text: "{}", start: 2, end: 3 },
    { text: "curto", start: 3, end: 2 },
    { text: "sem-tempo", start: "x", end: 4 },
    { text: "a".repeat(60), start: 4, end: 5 },
  ]);
  assert.deepEqual(words.slice(0, 3), [
    { text: "bprimeiro/b", startMs: 100, endMs: 400 },
    { text: "segundo", startMs: 1000, endMs: 1500 },
    { text: "curto", startMs: 3000, endMs: 3001 },
  ]);
  assert.equal(words.length, 4);
  assert.equal(words[3].text.length, 40);
  assert.equal(validateCaptions({ schema: "captions@1", language: "pt", words }).ok, true);
  assert.deepEqual(normalizeWords(/** @type {any} */ (null)), []);
});

test("CP-02: the srt breaks cues at pauses, 7 words, 42 characters and 5 seconds", () => {
  assert.equal(srtTime(3723004), "01:02:03,004");
  const w = (/** @type {string} */ text, /** @type {number} */ startMs, /** @type {number} */ endMs) => ({ text, startMs, endMs });
  const cuesOf = (/** @type {any[]} */ words) => toSrt(words).trim().split("\n\n").map((c) => c.split("\n")[2]);
  assert.deepEqual(cuesOf([w("um", 0, 200), w("dois", 300, 500), w("depois", 1200, 1500)]), ["um dois", "depois"]);
  assert.equal(cuesOf(Array.from({ length: 8 }, (_, i) => w("a", i * 100, i * 100 + 90))).length, 2);
  assert.equal(cuesOf([w("x".repeat(25), 0, 100), w("y".repeat(25), 150, 250)]).length, 2);
  assert.equal(cuesOf([w("a", 0, 2900), w("b", 3000, 5900)]).length, 2);
  assert.match(toSrt([w("oi", 0, 450)]), /^1\n00:00:00,000 --> 00:00:00,450\noi\n/);
  assert.equal(toSrt([]), "");
});

test("CP-03: transcricao.json and .srt are written, nothing temporary is left and 50001 words are accepted", async () => {
  const { base, dir } = videoFolder();
  try {
    const engine = fakeEngine(({ onEvent, audioFile, model, language }) => {
      assert.deepEqual([path.basename(audioFile), model, language], ["audio-16k.wav", "base", "pt"]);
      onEvent({ type: "info", duration: 61.5 });
      onEvent(segment(0, ["Olá,", "pessoal"]));
    });
    const result = await transcribeVideo(dir, "bruto/gravacao.mp4", { engine, ffmpeg: "ffmpeg-fake", probe: fakeProbe, run: fakeFfmpeg(), model: "base", language: "pt-BR" });
    const doc = JSON.parse(fs.readFileSync(result.file, "utf8"));
    assert.deepEqual([doc.schema, doc.language, doc.model, doc.engine, doc.remote, doc.durationMs, doc.source], ["transcription@1", "pt-BR", "base", "fake", false, 61500, "bruto/gravacao.mp4"]);
    assert.deepEqual(doc.words[0], { text: "Olá,", startMs: 0, endMs: 500 });
    assert.match(fs.readFileSync(result.srt, "utf8"), /Olá, pessoal/);
    assert.deepEqual(fs.readdirSync(path.join(dir, "trabalho")).sort(), ["audio-16k.wav", "indice.json", "transcricao.json", "transcricao.srt"]);
    const many = fakeEngine(({ onEvent }) => onEvent({ type: "segment", start: 0, end: 60000, words: Array.from({ length: 50001 }, (_, i) => ({ text: "a", start: i, end: i + 0.5 })) }));
    const big = await transcribeVideo(dir, "bruto/gravacao.mp4", { engine: many, ffmpeg: "f", probe: fakeProbe, run: fakeFfmpeg(), model: "base" });
    assert.equal(big.words, 50001);
    await assert.rejects(() => transcribeVideo(dir, "bruto/gravacao.mp4", { engine: fakeEngine(() => undefined), ffmpeg: "f", probe: fakeProbe, run: fakeFfmpeg(), model: "base" }), withCode("no_speech"));
  } finally {
    clean(base);
  }
});

test("CP-04: each segment is saved and reported as it arrives, and a failure keeps the partial file", async () => {
  const { base, dir } = videoFolder();
  const partial = path.join(dir, "trabalho", "transcricao.partial.jsonl");
  const lines = () => fs.readFileSync(partial, "utf8").trim().split("\n").filter((l) => l.includes('"words"')).length; // segment lines
  try {
    /** @type {any[]} */ const progress = [];
    const engine = fakeEngine(({ onEvent }) => {
      onEvent({ type: "info", duration: 30 });
      onEvent(segment(0, ["um"]));
      assert.equal(lines(), 1);
      onEvent(segment(10, ["dois"]));
      onEvent(segment(20, ["tres"]));
      assert.equal(lines(), 3);
    });
    await transcribeVideo(dir, "bruto/gravacao.mp4", { engine, ffmpeg: "f", probe: fakeProbe, run: fakeFfmpeg(), model: "base", onProgress: (p) => progress.push(p) });
    assert.deepEqual(progress.map((p) => [p.doneMs, p.totalMs, p.segments, p.words]), [[500, 30000, 1, 1], [10500, 30000, 2, 2], [20500, 30000, 3, 3]]);
    fs.rmSync(path.join(dir, "trabalho", "transcricao.json"));
    const failing = fakeEngine(({ onEvent }) => { onEvent(segment(0, ["um"])); throw new EngineError("engine_failed", "caiu"); });
    await assert.rejects(() => transcribeVideo(dir, "bruto/gravacao.mp4", { engine: failing, ffmpeg: "f", probe: fakeProbe, run: fakeFfmpeg(), model: "base" }), (e) => e instanceof TranscribeError && e.code === "engine_failed");
    assert.equal(lines(), 1);
    assert.equal(fs.existsSync(path.join(dir, "trabalho", "transcricao.json")), false);
  } finally {
    clean(base);
  }
});

const ffmpegPath = resolveBinary({ name: "ffmpeg", envVar: "HARNESS_FFMPEG_PATH" }).path;

test("CP-05: audio is extracted as 16 kHz mono WAV and failures carry a code", async () => {
  const base = tmp("audio ");
  const output = path.join(base, "a.wav");
  try {
    /** @type {string[][]} */ const calls = [];
    await extractAudio({ ffmpeg: "ffmpeg-fake", probe: fakeProbe, input: "in.mp4", output, run: fakeFfmpeg(calls) });
    const [bin, ...args] = calls[0];
    assert.equal(bin, "ffmpeg-fake");
    assert.equal(args[args.indexOf("-i") + 1], "in.mp4");
    assert.deepEqual([args.includes("-vn"), args[args.indexOf("-ac") + 1], args[args.indexOf("-ar") + 1]], [true, "1", "16000"]);
    assert.ok(fs.existsSync(output));
    const fail = (/** @type {any} */ r) => () => extractAudio({ ffmpeg: "f", probe: fakeProbe, input: "in.mp4", output, run: async () => r });
    await assert.rejects(fail({ code: 1, stderr: "Stream map '0:a:0' matches no streams.", timedOut: false }), withCode("no_audio"));
    await assert.rejects(fail({ code: 1, stderr: "boom", timedOut: false }), withCode("audio_extract_failed"));
    await assert.rejects(fail({ code: null, stderr: "", timedOut: true }), withCode("audio_extract_failed"));
    await assert.rejects(() => extractAudio({ ffmpeg: "f", probe: fakeProbe, input: "in.mp4", output, run: async () => { throw new Error("ENOENT"); } }), withCode("audio_extract_failed"));
    if (ffmpegPath) { // the real message of a video without audio must map to no_audio
      const silent = path.join(base, "mudo.mp4");
      assert.equal(spawnSync(ffmpegPath, ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc2=size=160x120:rate=10", "-t", "1", "-an", silent], { windowsHide: true }).status, 0);
      await assert.rejects(() => extractAudio({ ffmpeg: ffmpegPath, input: silent, output: path.join(base, "b.wav") }), withCode("no_audio"));
    }
  } finally {
    clean(base);
  }
});

test("CP-06: model and language come from an allow list and nothing runs otherwise", async () => {
  const { base, dir } = videoFolder();
  try {
    let ran = 0;
    const engine = fakeEngine(() => { ran += 1; });
    const run = async () => { ran += 1; return { code: 0, stdout: "", stderr: "", timedOut: false }; };
    const go = (/** @type {any} */ over) => () => transcribeVideo(dir, "bruto/gravacao.mp4", { engine, ffmpeg: "f", probe: fakeProbe, run, model: "base", ...over });
    for (const model of ["--help", "../x", "turbo-x"]) await assert.rejects(go({ model }), withCode("invalid_model"), model);
    for (const language of ["--help", "portugues", "../x", "PT"]) await assert.rejects(go({ language }), withCode("invalid_language"), language);
    await assert.rejects(() => transcribeVideo(dir, "../fora.mp4", { engine, ffmpeg: "f", probe: fakeProbe, run, model: "base" }), withCode("invalid_path"));
    await assert.rejects(() => transcribeVideo(dir, "bruto/nada.mp4", { engine, ffmpeg: "f", probe: fakeProbe, run, model: "base" }), withCode("file_not_found"));
    assert.equal(ran, 0);
  } finally {
    clean(base);
  }
});

test("CP-07: a remote engine needs explicit consent before the audio is even extracted", async () => {
  const { base, dir } = videoFolder();
  try {
    /** @type {string[][]} */ const calls = [];
    const remote = fakeEngine(({ onEvent }) => onEvent(segment(0, ["oi"])), true);
    for (const consent of [undefined, false, /** @type {any} */ ("yes")]) {
      await assert.rejects(() => transcribeVideo(dir, "bruto/gravacao.mp4", { engine: remote, ffmpeg: "f", probe: fakeProbe, run: fakeFfmpeg(calls), model: "base", consent }), withCode("consent_required"));
    }
    assert.equal(calls.length, 0);
    /** @type {boolean[]} */ const downloads = [];
    const local = fakeEngine(({ onEvent, allowDownload }) => { downloads.push(allowDownload); onEvent(segment(0, ["oi"])); });
    for (const allowDownload of [undefined, /** @type {any} */ ("yes"), true]) await transcribeVideo(dir, "bruto/gravacao.mp4", { engine: local, ffmpeg: "f", probe: fakeProbe, run: fakeFfmpeg(), model: "base", allowDownload });
    assert.deepEqual(downloads, [false, false, true]);
    const allowed = await transcribeVideo(dir, "bruto/gravacao.mp4", { engine: remote, ffmpeg: "f", probe: fakeProbe, run: fakeFfmpeg(calls), model: "base", consent: true });
    assert.equal(JSON.parse(fs.readFileSync(allowed.file, "utf8")).remote, true);
    assert.equal(createWorkerEngine({ file: process.execPath }).remote, false);
  } finally {
    clean(base);
  }
});

test("CP-08: the worker protocol ignores noise and turns errors, a missing done and cancellation into codes", async () => {
  const base = tmp("motor ");
  const script = (/** @type {string} */ name, /** @type {string} */ code) => { const f = path.join(base, `${name}.js`); fs.writeFileSync(f, code); return createWorkerEngine({ file: process.execPath, args: [f] }); };
  const say = (/** @type {object} */ o) => `console.log(${JSON.stringify(JSON.stringify(o))});`;
  const opts = { audioFile: "a.wav", model: "base", language: "pt" };
  try {
    assert.equal(parseWorkerLine("warning: x"), null);
    assert.equal(parseWorkerLine('{"type":"other"}'), null);
    assert.equal(parseWorkerLine("{broken"), null);
    /** @type {any[]} */ const events = [];
    const good = script("good", `console.log("ruido");${say({ type: "info", duration: 1 })}console.log(JSON.stringify({type:"segment",words:[{text:process.argv.slice(2).join(" ")}]}));${say({ type: "done" })}`);
    await good.run({ ...opts, vad: false, onEvent: (/** @type {any} */ e) => events.push(e) });
    assert.deepEqual(events.map((e) => e.type), ["info", "segment"]);
    assert.equal(events[1].words[0].text, "--audio a.wav --model base --language pt --no-vad");
    await good.run({ ...opts, allowDownload: true, onEvent: (/** @type {any} */ e) => events.push(e) });
    assert.equal(events[3].words[0].text, "--audio a.wav --model base --language pt --allow-download");
    await assert.rejects(() => script("bad", `${say({ type: "error", message: "modelo ausente" })}process.exitCode=1;`).run(opts), (e) => e instanceof EngineError && /modelo ausente/.test(e.message));
    await assert.rejects(() => script("nodone", say({ type: "info", duration: 1 })).run(opts), withCode("engine_failed"));
    await assert.rejects(() => createWorkerEngine({ file: path.join(base, "no-such-program.exe") }).run(opts), withCode("engine_failed"));
    await assert.rejects(() => good.run({ ...opts, onEvent: () => { throw Object.assign(new Error("disco cheio"), { code: "ENOSPC" }); } }), withCode("ENOSPC"));
    const hang = script("hang", "setInterval(() => {}, 1000);");
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 200);
    await assert.rejects(() => hang.run({ ...opts, signal: controller.signal }), withCode("cancelled"));
    await assert.rejects(() => hang.run({ ...opts, signal: AbortSignal.abort() }), withCode("cancelled"));
    assert.equal(resolveLocalEngine({ env: {}, exists: () => false, list: () => [], platform: "win32", home: base }), null);
  } finally {
    clean(base);
  }
});

const whisper = resolveWhisper();
const python = whisper.found && whisper.engine !== "custom" ? whisper.path : null;

test("CP-09: long audio is read in contiguous windows that are cut inside silences (skipped without Python)", { skip: !python && "the transcription environment is not installed" }, () => {
  const base = tmp("janelas ");
  try {
    const rate = 16000;
    const seconds = 130;
    const silences = [[55, 56], [100, 101]];
    const data = Buffer.alloc(rate * seconds * 2);
    for (let i = 0; i < rate * seconds; i += 1) {
      const t = i / rate;
      if (!silences.some(([a, b]) => t >= a && t < b)) data.writeInt16LE(i % 40 < 20 ? 8000 : -8000, i * 2);
    }
    const header = Buffer.alloc(44);
    header.write("RIFF", 0); header.writeUInt32LE(36 + data.length, 4); header.write("WAVEfmt ", 8);
    header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22); header.writeUInt32LE(rate, 24);
    header.writeUInt32LE(rate * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34); header.write("data", 36); header.writeUInt32LE(data.length, 40);
    const wav = path.join(base, "a.wav");
    fs.writeFileSync(wav, Buffer.concat([header, data]));
    const code = "import json,runpy,sys,wave\nns=runpy.run_path(sys.argv[1])\nwith wave.open(sys.argv[2],'rb') as w: print(json.dumps(list(ns['plan_windows'](w,60,30))))";
    const r = spawnSync(/** @type {string} */ (python), ["-I", "-c", code, WORKER_SCRIPT, wav], { encoding: "utf8", windowsHide: true });
    assert.equal(r.status, 0, r.stderr);
    /** @type {[number, number][]} */ const windows = JSON.parse(r.stdout);
    assert.equal(windows.length, 3);
    let next = 0;
    for (const [start, count] of windows) {
      assert.equal(start, next);
      assert.ok(count <= 60 * rate);
      next = start + count;
    }
    assert.equal(next, seconds * rate);
    windows.slice(1).forEach(([start], i) => assert.ok(start / rate >= silences[i][0] && start / rate < silences[i][1], `cut at ${start / rate}s`));
  } finally {
    clean(base);
  }
});
