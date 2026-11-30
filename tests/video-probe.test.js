// @ts-check
// EP-27.03: media probe of a recorded video (ADR-021). Fixtures follow real ffprobe 9.1 JSON.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { describeProbe } = require("../ui/server/services/video-probe-describe.service");
const { probeFile, probeVideo, checkLimits, ProbeError } = require("../ui/server/services/video-probe.service");
const { resolveBinary } = require("../tools/lib/video/binaries");

/** @param {Record<string, any>} [video] @param {Record<string, any>} [format] @param {any[] | null} [extra] */
function raw(video = {}, format = {}, extra = null) {
  const streams = [
    { codec_type: "video", codec_name: "h264", pix_fmt: "yuv420p", width: 1920, height: 1080, r_frame_rate: "30/1", avg_frame_rate: "30/1", nb_frames: "60", start_time: "0.000000", duration: "2.000000", ...video },
    ...(extra || [{ codec_type: "audio", codec_name: "aac", sample_rate: "48000", channels: 2 }]),
  ];
  return { streams, format: { duration: "2.000000", start_time: "0.000000", format_name: "mov,mp4,m4a,3gp,3g2,mj2", ...format } };
}

/** @param {any} r */
function ok(r) {
  assert.equal(r.ok, true, JSON.stringify(r));
  return r;
}

const DISPLAY_MATRIX = (/** @type {number} */ rotation) => [{ side_data_type: "Display Matrix", rotation }];

test("CP-01: a phone video stored as 1920x1080 with rotation 90 reports 1080x1920", () => {
  const r = ok(describeProbe(raw({ side_data_list: DISPLAY_MATRIX(90) })));
  assert.deepEqual([r.probe.width, r.probe.height, r.probe.storedWidth, r.probe.storedHeight, r.probe.rotation], [1080, 1920, 1920, 1080, 90]);
  assert.equal(r.probe.schema, "video-probe@1");
});

test("CP-02: width and height swap only for 90 and 270, and non-square pixels correct the width with a warning", () => {
  const dims = (/** @type {any} */ v) => { const r = ok(describeProbe(raw(v))); return [r.probe.width, r.probe.height, r.probe.rotation]; };
  assert.deepEqual(dims({ side_data_list: DISPLAY_MATRIX(-90) }), [1080, 1920, 270]);
  assert.deepEqual(dims({ side_data_list: DISPLAY_MATRIX(270) }), [1080, 1920, 270]);
  assert.deepEqual(dims({ side_data_list: DISPLAY_MATRIX(180) }), [1920, 1080, 180]);
  assert.deepEqual(dims({ tags: { rotate: "90" } }), [1080, 1920, 90]);
  assert.deepEqual(dims({}), [1920, 1080, 0]);
  const anamorphic = ok(describeProbe(raw({ width: 1440, height: 1080, sample_aspect_ratio: "4:3" })));
  assert.deepEqual([anamorphic.probe.width, anamorphic.probe.height], [1920, 1080]);
  assert.ok(anamorphic.warnings.some((/** @type {{ code: string }} */ w) => w.code === "non_square_pixels"));
});

test("CP-03: variable frame rate is detected from the average against the nominal rate", () => {
  const vfr = ok(describeProbe(raw({ r_frame_rate: "30/1", avg_frame_rate: "630/29", nb_frames: "63", duration: "2.9" }, { duration: "2.900000" })));
  assert.equal(vfr.probe.fpsVariable, true);
  assert.equal(vfr.probe.fps, 21.724);
  assert.ok(vfr.warnings.some((/** @type {{ code: string }} */ w) => w.code === "variable_fps"));
  const cfr = ok(describeProbe(raw({ avg_frame_rate: "46125/1538", nb_frames: "60" })));
  assert.equal(cfr.probe.fpsVariable, false);
  assert.ok(!cfr.warnings.some((/** @type {{ code: string }} */ w) => w.code === "variable_fps"));
});

test("CP-04: audio information and the no_audio, hdr_source and odd_start_time warnings", () => {
  const codes = (/** @type {any} */ r) => r.warnings.map((/** @type {{ code: string }} */ w) => w.code);
  const withAudio = ok(describeProbe(raw()));
  assert.deepEqual(withAudio.probe.audio, { codec: "aac", sampleRate: 48000, channels: 2 });
  assert.equal(withAudio.probe.hasAudio, true);
  assert.deepEqual(withAudio.warnings, []);
  const silent = ok(describeProbe(raw({}, {}, [])));
  assert.deepEqual([silent.probe.hasAudio, silent.probe.audio], [false, null]);
  assert.deepEqual(codes(silent), ["no_audio"]);
  assert.ok(codes(ok(describeProbe(raw({ color_transfer: "arib-std-b67" })))).includes("hdr_source"));
  assert.ok(codes(ok(describeProbe(raw({ start_time: "-3.000000" })))).includes("odd_start_time"));
  assert.ok(codes(ok(describeProbe(raw({ nb_frames: "30" })))).includes("frame_count_mismatch"));
});

test("CP-05: a file over the size or duration limit is refused and no limit passes 12 hours", () => {
  const probe = { sizeBytes: 1000, durationMs: 60000 };
  assert.doesNotThrow(() => checkLimits(probe));
  assert.throws(() => checkLimits({ ...probe, sizeBytes: 2001 }, { maxBytes: 2000 }), (e) => e instanceof ProbeError && e.code === "too_large");
  assert.throws(() => checkLimits({ ...probe, durationMs: 61000 }, { maxDurationMs: 60000 }), (e) => e instanceof ProbeError && e.code === "too_long");
  const sevenHours = { sizeBytes: 1, durationMs: 13 * 3600 * 1000 };
  assert.throws(() => checkLimits(sevenHours, { maxDurationMs: Number.MAX_SAFE_INTEGER }), (e) => e instanceof ProbeError && e.code === "too_long");
});

test("CP-06: errors carry a code: missing file, not media, missing ffprobe, timeout and no video stream", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "probe-"));
  const file = path.join(dir, "x.mp4");
  fs.writeFileSync(file, "not a video");
  const codeOf = async (/** @type {() => Promise<any>} */ f) => { try { await f(); return "no error"; } catch (e) { return e instanceof ProbeError ? e.code : String(e); } };
  const fake = (/** @type {any} */ r) => async () => r;
  try {
    assert.equal(await codeOf(() => probeFile(path.join(dir, "missing.mp4"), { ffprobe: "x" })), "file_not_found");
    assert.equal(await codeOf(() => probeFile(dir, { ffprobe: "x" })), "file_not_found");
    assert.equal(await codeOf(() => probeFile(file, { ffprobe: "x", run: fake({ code: 1, stdout: "", stderr: "Invalid data found\nmore", timedOut: false }) })), "not_media");
    assert.equal(await codeOf(() => probeFile(file, { ffprobe: "x", run: fake({ code: null, stdout: "", stderr: "", timedOut: true }) })), "probe_timeout");
    assert.equal(await codeOf(() => probeFile(file, { ffprobe: "x", run: fake({ code: 0, stdout: "{oops", stderr: "", timedOut: false }) })), "invalid_probe_output");
    assert.equal(await codeOf(() => probeFile(file, { ffprobe: "x", run: async () => { throw new Error("spawn ENOENT"); } })), "ffprobe_failed");
    const audioOnly = JSON.stringify({ streams: [{ codec_type: "audio" }], format: { duration: "5" } });
    assert.equal(await codeOf(() => probeFile(file, { ffprobe: "x", run: fake({ code: 0, stdout: audioOnly, stderr: "", timedOut: false }) })), "no_video_stream");
    const saved = process.env.HARNESS_FFPROBE_PATH;
    process.env.HARNESS_FFPROBE_PATH = path.join(dir, "no-such-ffprobe.exe");
    try { assert.equal(await codeOf(() => probeFile(file)), "ffprobe_missing"); } finally { if (saved === undefined) delete process.env.HARNESS_FFPROBE_PATH; else process.env.HARNESS_FFPROBE_PATH = saved; }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("CP-07: sonda.json is written inside the video folder, paths cannot escape and ffprobe gets an argument vector", async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "vídeo sonda "));
  const dir = path.join(base, "reel 01");
  fs.mkdirSync(path.join(dir, "bruto"), { recursive: true });
  fs.writeFileSync(path.join(dir, "bruto", "gravação.mp4"), "x");
  /** @type {string[][]} */ const calls = [];
  const run = async (/** @type {string} */ file, /** @type {string[]} */ args) => {
    calls.push([file, ...args]);
    return { code: 0, stdout: JSON.stringify(raw({ side_data_list: DISPLAY_MATRIX(90) }, {}, [])), stderr: "", timedOut: false };
  };
  try {
    const result = await probeVideo(dir, "bruto/gravação.mp4", { ffprobe: "ffprobe-fake", run });
    const written = JSON.parse(fs.readFileSync(path.join(dir, "trabalho", "sonda.json"), "utf8"));
    assert.deepEqual([written.schema, written.source, written.width, written.height], ["video-probe@1", "bruto/gravação.mp4", 1080, 1920]);
    assert.deepEqual(written.warnings.map((/** @type {{ code: string }} */ w) => w.code), ["no_audio"]);
    assert.equal(result.file, path.join(dir, "trabalho", "sonda.json"));
    assert.ok(!fs.readdirSync(path.join(dir, "trabalho")).some((n) => n.endsWith(".tmp")));
    const [bin, ...args] = calls[0];
    assert.equal(bin, "ffprobe-fake");
    assert.equal(args[args.indexOf("-i") + 1], path.join(dir, "bruto", "gravação.mp4"));
    await assert.rejects(() => probeVideo(dir, "../fora.mp4", { ffprobe: "x", run }), (e) => /** @type {any} */ (e).code === "invalid_path");
    await assert.rejects(() => probeVideo(dir, "/etc/x.mp4", { ffprobe: "x", run }), (e) => /** @type {any} */ (e).code === "invalid_path");
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

const ffmpeg = resolveBinary({ name: "ffmpeg", envVar: "HARNESS_FFMPEG_PATH" }).path;
const ffprobe = resolveBinary({ name: "ffprobe", envVar: "HARNESS_FFPROBE_PATH" }).path;

test("CP-08: the real ffprobe agrees with clips made by ffmpeg (skipped without ffmpeg)", { skip: !(ffmpeg && ffprobe) && "ffmpeg is not installed" }, async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "vídeo real "));
  const make = (/** @type {string[]} */ args) => assert.equal(spawnSync(/** @type {string} */ (ffmpeg), ["-y", "-loglevel", "error", ...args], { windowsHide: true }).status, 0);
  try {
    const landscape = path.join(base, "paisagem.mp4");
    make(["-f", "lavfi", "-i", "testsrc2=size=640x360:rate=30", "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000", "-t", "2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", landscape]);
    const rotated = path.join(base, "girado.mp4");
    make(["-display_rotation", "90", "-i", landscape, "-c", "copy", rotated]);
    const vfr = path.join(base, "vfr.mp4");
    make(["-f", "lavfi", "-i", "testsrc2=size=640x360:rate=30", "-t", "3", "-vf", "select='lt(mod(n,10),5)+gte(mod(n,10),8)'", "-fps_mode", "passthrough", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an", vfr]);
    const a = await probeFile(rotated, { ffprobe: ffprobe || undefined });
    assert.deepEqual([a.probe.width, a.probe.height, a.probe.rotation, a.probe.hasAudio, a.probe.fpsVariable], [360, 640, 90, true, false]);
    assert.ok(Math.abs(a.probe.durationMs - 2000) < 100);
    const b = await probeFile(vfr, { ffprobe: ffprobe || undefined });
    assert.deepEqual([b.probe.fpsVariable, b.probe.hasAudio], [true, false]);
    assert.deepEqual(b.warnings.map((w) => w.code).sort(), ["no_audio", "variable_fps"]);
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});
