// @ts-check
// EP-27.07: composition of the final video (ADR-021).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { snapSegments, outputFrames, framesToMs, remapWords } = require("../ui/server/services/video-timeline.service");
const { buildFilter, buildArgs, captionList, transparentPng } = require("../ui/server/services/video-compose-plan.service");
const { renderVideo, runFfmpeg, freeOutput } = require("../ui/server/services/video-render.service");
const { buildCaptions } = require("../ui/server/services/video-captions-layout.service");
const { validateVideoEdit } = require("../ui/server/services/video-schema.service");
const { probeFile } = require("../ui/server/services/video-probe.service");
const { resolveBinary, resolveBrowser } = require("../tools/lib/video/binaries");

const ffmpeg = resolveBinary({ name: "ffmpeg", envVar: "HARNESS_FFMPEG_PATH" }).path;
const ffprobe = resolveBinary({ name: "ffprobe", envVar: "HARNESS_FFPROBE_PATH" }).path;
const REAL = { skip: !(ffmpeg && ffprobe) && "ffmpeg is not installed" };
const REAL_CAPTIONS = { skip: !(ffmpeg && ffprobe && resolveBrowser().found && process.platform === "win32") && "needs ffmpeg and Windows with Chrome or Edge" };
/** @param {string} code */
const withCode = (code) => (/** @type {any} */ e) => e.code === code;

/** A video folder in a path with space and accent. */
function folder() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "vídeo final "));
  fs.mkdirSync(path.join(base, "bruto"), { recursive: true });
  return base;
}
/** @param {string} dir */
const clean = (dir) => fs.rmSync(dir, { recursive: true, force: true });
/** @param {string[]} args */
function make(args) {
  const r = spawnSync(/** @type {string} */ (ffmpeg), ["-y", "-loglevel", "error", ...args], { encoding: "utf8", windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
}
/** 6 s: red, lime, blue (2 s each), with one short beep at 4.5 s. @param {string} file */
function colours(file) {
  const src = (/** @type {string} */ c) => ["-f", "lavfi", "-i", `color=${c}:size=540x960:rate=30:duration=2`];
  make([...src("red"), ...src("lime"), ...src("blue"), "-f", "lavfi", "-i", "aevalsrc='if(between(t,4.5,4.6),0.8*sin(2*PI*1000*t),0)':sample_rate=48000:duration=6",
    "-filter_complex", "[0:v][1:v][2:v]concat=n=3:v=1:a=0[v]", "-map", "[v]", "-map", "3:a", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", file]);
}
/** Average colour of a region in output frame n. */
function colourAt(/** @type {string} */ file, /** @type {number} */ n, crop = "200:200:440:400") {
  const r = spawnSync(/** @type {string} */ (ffmpeg), ["-v", "error", "-i", file, "-vf", `select=eq(n\\,${n}),crop=${crop},scale=1:1:flags=area`, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { windowsHide: true });
  assert.equal(r.status, 0, String(r.stderr));
  return [...r.stdout.subarray(0, 3)];
}
/** @param {number[]} rgb */
const dominant = (rgb) => ["red", "lime", "blue"][rgb.indexOf(Math.max(...rgb))];
const KEEP = [{ from: 0, to: 2000 }, { from: 4000, to: 6000 }];
/** @param {object} [over] */
const edit = (over = {}) => ({ schema: "video-edit@1", fps: 30, size: { w: 1080, h: 1920 }, source: "bruto/a.mp4", ...over });

test("CP-01: cuts snap to the frame grid and words follow them", () => {
  const segments = snapSegments(KEEP, 30, 6000);
  assert.deepEqual(segments, [{ from: 0, to: 60 }, { from: 120, to: 180 }]);
  assert.deepEqual([outputFrames(segments), framesToMs(outputFrames(segments), 30)], [120, 4000]);
  assert.deepEqual(snapSegments(undefined, 30, 5990), [{ from: 0, to: 179 }]);
  assert.deepEqual(snapSegments([{ from: 100, to: 105 }, { from: 5900, to: 9999 }], 30, 6000), [{ from: 177, to: 180 }]);
  const w = (/** @type {string} */ text, /** @type {number} */ startMs, /** @type {number} */ endMs) => ({ text, startMs, endMs });
  const out = remapWords([w("um", 500, 900), w("fora", 2500, 2900), w("beira", 1800, 2100), w("dois", 4500, 4900), w("fim", 5900, 6400)], segments, 30);
  assert.deepEqual(out, [w("um", 500, 900), w("beira", 1800, 2000), w("dois", 2500, 2900)]);
});

test("CP-02: the plan cuts picture and sound with the same ranges and passes an argument vector", () => {
  const spec = { segments: snapSegments(KEEP, 30, 6000), sourceFrames: 180, fps: 30, size: { w: 1080, h: 1920 }, fit: /** @type {const} */ ("cover"), hasAudio: true, captions: true, music: { gainDb: -22 }, loudnorm: true };
  const { script, hasSound } = buildFilter(spec);
  assert.equal(hasSound, true);
  const ranges = [...script.matchAll(/a?select='([^']+)'/g)].map((m) => m[1]);
  assert.equal(ranges.length, 2);
  assert.equal(ranges[0], ranges[1]);
  assert.match(script, /asetnsamples=n=1600:p=0/);
  assert.match(script, /\[base\]\[cap\]overlay/);
  assert.match(script, /\[2:a:0\].*volume=-22dB/);
  assert.match(script, /amix=inputs=2:duration=first:normalize=0,loudnorm=I=-16/);
  const args = buildArgs({ ...spec, source: "C:/pasta com espaço/a.mp4", captionList: "l.ffconcat", musicFile: "m.mp3", filterFile: "f.filter", output: "o.tmp" });
  assert.equal(args[args.indexOf("-i") + 1], "C:/pasta com espaço/a.mp4");
  assert.deepEqual(args.slice(args.indexOf("-safe"), args.indexOf("-safe") + 5), ["-safe", "0", "-f", "concat", "-i"]);
  assert.deepEqual([args[args.indexOf("-frames:v") + 1], args[args.indexOf("-t") + 1], args.at(-1)], ["120", "4.000000", "o.tmp"]);
  const plain = buildFilter({ ...spec, segments: [{ from: 0, to: 180 }], captions: false, music: null, hasAudio: false, loudnorm: false, fit: "contain" });
  assert.doesNotMatch(plain.script, /select=|\[cap\]|\[a\]/);
  assert.match(plain.script, /gblur=[^;]*\[bg\];\n\[fgsrc\]scale=1080:1920:force_original_aspect_ratio=decrease\[fg\]/);
  assert.equal(plain.hasSound, false);
});

test("CP-03: the caption list follows the frame table and the blank image is a transparent PNG", () => {
  const text = captionList([{ image: null, startFrame: 0, endFrame: 15 }, { image: "00000.png", startFrame: 15, endFrame: 36 }], { fps: 30, folder: "legenda", blank: "vazia.png" });
  assert.equal(text, "ffconcat version 1.0\nfile vazia.png\noption framerate 30\nduration 0.500000\nfile legenda/00000.png\noption framerate 30\nduration 0.700000\nfile vazia.png\noption framerate 30\n");
  assert.throws(() => captionList([{ image: "../x.png", startFrame: 0, endFrame: 1 }], { fps: 30, folder: "legenda", blank: "v.png" }), withCode("invalid_caption_states"));
  const png = transparentPng(16, 32);
  assert.deepEqual([...png.subarray(1, 4)].map((c) => String.fromCharCode(c)).join(""), "PNG");
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [16, 32, 6]);
});

test("CP-04: what is not built is refused before ffmpeg, and the CLI asks for the caption style", async () => {
  const run = (/** @type {object} */ over) => () => renderVideo(os.tmpdir(), edit(over), { ffmpeg: "no-such-ffmpeg" });
  await assert.rejects(run({ cuts: { mode: "auto-silence" } }), withCode("cuts_not_available"));
  await assert.rejects(run({ overlays: [{ from: 0, to: 100, screen: "titulo" }] }), withCode("overlays_not_available"));
  await assert.rejects(run({ style: "estilos/a.json" }), withCode("style_not_available"));
  await assert.rejects(run({ fit: "stretch" }), withCode("invalid_edit"));
  assert.deepEqual(validateVideoEdit(edit({ fit: "contain" })).errors, []);
  assert.deepEqual(validateVideoEdit(edit({ fit: "x" })).errors.map((e) => e.path), ["fit"]);
  const cli = spawnSync(process.execPath, [path.join(__dirname, "..", "tools", "video-render.js"), "p", "v", "--source", "bruto/a.mp4"], { encoding: "utf8", windowsHide: true });
  assert.equal(cli.status, 2);
  for (const name of ["yellow", "box", "band"]) assert.match(cli.stderr, new RegExp(name));
});

test("CP-05: a real render removes the cut part to the frame and keeps sound in step", REAL, async () => {
  const dir = folder();
  try {
    colours(path.join(dir, "bruto", "a.mp4"));
    const result = await renderVideo(dir, edit({ cuts: { mode: "manual", keep: KEEP } }), { loudnorm: false });
    assert.deepEqual([result.output, result.frames, result.durationMs], ["saida/final.mp4", 120, 4000]);
    assert.deepEqual([0, 59, 60, 119].map((n) => dominant(colourAt(result.file, n))), ["red", "red", "blue", "blue"]);
    const { probe } = await probeFile(result.file);
    assert.deepEqual([probe.width, probe.height, probe.fps, probe.hasAudio], [1080, 1920, 30, true]);
    assert.ok(Math.abs(probe.durationMs - 4000) <= 40, String(probe.durationMs));
    const silence = spawnSync(/** @type {string} */ (ffmpeg), ["-hide_banner", "-i", result.file, "-af", "silencedetect=noise=-30dB:d=0.2", "-f", "null", "-"], { encoding: "utf8", windowsHide: true }).stderr;
    const beep = Number((/silence_end: ([\d.]+)/.exec(silence) || [])[1]); // the beep at 4.5 s must now be at 2.5 s
    assert.ok(Math.abs(beep - 2.5) <= 0.05, `beep at ${beep}`);
    const report = JSON.parse(fs.readFileSync(path.join(dir, "trabalho", "render.json"), "utf8"));
    assert.ok(report.timingsMs.probe >= 0 && report.timingsMs.compose > 0);
    assert.deepEqual(fs.readdirSync(path.join(dir, "saida")), ["final.mp4"]);
  } finally {
    clean(dir);
  }
});

test("CP-06: captions appear and disappear on the exact frame, following the cuts", REAL_CAPTIONS, async () => {
  const dir = folder();
  try {
    colours(path.join(dir, "bruto", "a.mp4"));
    const spoken = [{ text: "um", startMs: 500, endMs: 900 }, { text: "fora", startMs: 2500, endMs: 2900 }, { text: "dois", startMs: 4500, endMs: 4900 }];
    const captions = buildCaptions(remapWords(spoken, snapSegments(KEEP, 30, 6000), 30), { language: "pt", style: { preset: "band", font: "Segoe UI", fontSize: 104 } });
    fs.mkdirSync(path.join(dir, "trabalho"));
    fs.writeFileSync(path.join(dir, "trabalho", "captions.json"), JSON.stringify(captions));
    const result = await renderVideo(dir, edit({ cuts: { mode: "manual", keep: KEEP }, captions: { mode: "word", file: "trabalho/captions.json" } }), { loudnorm: false });
    const covered = (/** @type {number} */ n) => { const c = colourAt(result.file, n, "120:80:480:1365"); return Math.max(...c) < 225; };
    assert.deepEqual([14, 15, 35, 36, 74, 75, 95, 96].map(covered), [false, true, true, false, false, true, true, false]);
    assert.equal(dominant(colourAt(result.file, 15)), "red", "the video stays visible around the caption");
    assert.ok(result.timingsMs.captions > 0);
  } finally {
    clean(dir);
  }
});

test("CP-07: earlier outputs are kept, and cancel, timeout and failure leave nothing half written", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "saida "));
  try {
    assert.equal(path.basename(freeOutput(dir)), "final.mp4");
    fs.writeFileSync(path.join(dir, "final.mp4"), "x");
    assert.equal(path.basename(freeOutput(dir)), "final-2.mp4");
    const node = process.execPath;
    const hang = ["-e", "setInterval(()=>{},1000)"];
    await assert.rejects(() => runFfmpeg(node, hang, { timeoutMs: 200 }), withCode("render_timeout"));
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 200);
    await assert.rejects(() => runFfmpeg(node, hang, { timeoutMs: 10000, signal: controller.signal }), withCode("cancelled"));
    await assert.rejects(() => runFfmpeg(node, ["-e", "console.error('boom');process.exit(1)"], { timeoutMs: 10000 }), (e) => /** @type {any} */ (e).code === "ffmpeg_failed" && /boom/.test(/** @type {Error} */ (e).message));
    /** @type {number[]} */ const times = [];
    await runFfmpeg(node, ["-e", "console.log('out_time_us=1500000')"], { timeoutMs: 10000, onTime: (ms) => times.push(ms) });
    assert.deepEqual(times, [1500]);
    if (ffmpeg && ffprobe) {
      fs.mkdirSync(path.join(dir, "v", "bruto"), { recursive: true });
      colours(path.join(dir, "v", "bruto", "a.mp4"));
      await assert.rejects(() => renderVideo(path.join(dir, "v"), edit(), { timeoutMs: 1 }), withCode("render_timeout"));
      assert.deepEqual(fs.readdirSync(path.join(dir, "v", "saida")), []);
    }
  } finally {
    clean(dir);
  }
});

test("CP-08: music is mixed in, loudness is raised and a silent source stays without a sound track", REAL, async () => {
  const dir = folder();
  try {
    fs.mkdirSync(path.join(dir, "imagens"));
    make(["-f", "lavfi", "-i", "color=red:size=270x480:rate=30:duration=3", "-c:v", "libx264", "-pix_fmt", "yuv420p", path.join(dir, "bruto", "a.mp4")]);
    make(["-f", "lavfi", "-i", "sine=frequency=330:sample_rate=48000:duration=1", path.join(dir, "imagens", "trilha.wav")]);
    const silent = await renderVideo(dir, edit());
    assert.equal((await probeFile(silent.file)).probe.hasAudio, false);
    const withMusic = edit({ music: { file: "imagens/trilha.wav", gainDb: -30 } });
    const quiet = await renderVideo(dir, withMusic, { loudnorm: false });
    const loud = await renderVideo(dir, withMusic);
    const volume = (/** @type {string} */ f) => Number((/mean_volume: ([-\d.]+) dB/.exec(spawnSync(/** @type {string} */ (ffmpeg), ["-hide_banner", "-i", f, "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8", windowsHide: true }).stderr) || [])[1]);
    assert.ok(Math.abs((await probeFile(loud.file)).probe.durationMs - 3000) <= 40, "the 1 s track is looped, the video is not shortened");
    assert.ok(volume(loud.file) > volume(quiet.file) + 8, `${volume(quiet.file)} -> ${volume(loud.file)}`);
    assert.deepEqual([silent.output, quiet.output, loud.output], ["saida/final.mp4", "saida/final-2.mp4", "saida/final-3.mp4"]);
    await assert.rejects(() => renderVideo(dir, edit({ music: { file: "imagens/nada.mp3", gainDb: -20 } })), withCode("music_missing"));
    await assert.rejects(() => renderVideo(dir, edit({ captions: { mode: "word", file: "trabalho/nada.json" } })), withCode("captions_missing"));
  } finally {
    clean(dir);
  }
});

test("CP-09: a landscape source is cropped with a warning or kept whole over a blurred copy", REAL, async () => {
  const dir = folder();
  try {
    make(["-f", "lavfi", "-i", "color=red:size=640x360:rate=30:duration=1", "-c:v", "libx264", "-pix_fmt", "yuv420p", path.join(dir, "bruto", "a.mp4")]);
    const cover = await renderVideo(dir, edit({ fit: "cover" }));
    const contain = await renderVideo(dir, edit({ fit: "contain" }));
    assert.ok(colourAt(cover.file, 5, "200:100:440:40")[0] > 200);
    const top = colourAt(contain.file, 5, "200:100:440:40");
    assert.ok(top[0] > 150 && top[1] < 60, `the bar shows the picture blurred, not black: ${top}`);
    assert.ok(colourAt(contain.file, 5, "200:100:440:910")[0] > 200);
    assert.deepEqual([cover.warnings.some((w) => w.code === "cropped"), contain.warnings.some((w) => w.code === "cropped")], [true, false]);
  } finally {
    clean(dir);
  }
});

test("CP-10: the video commands find the projects folder from HARNESS_PROJECTS_DIR, like the server does", () => {
  const { projectsRoot } = require("../tools/lib/video/paths");
  assert.equal(projectsRoot("/repo", {}), path.join("/repo", "projects"));
  assert.equal(projectsRoot("/repo", { HARNESS_PROJECTS_DIR: path.resolve("/dados/projetos com espaço") }), path.resolve("/dados/projetos com espaço"));
});
