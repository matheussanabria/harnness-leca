// @ts-check
// EP-30.09 RF1, RF4, RF5, RF6: the audio track of a motion export. Browser tests are skipped without Chrome or Edge,
// and the ffmpeg inspection is skipped without ffmpeg on PATH (ffmpeg is never needed to export).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { createProjectFixture } = require("./helpers/project-fixture");
const { runExport } = require("../ui/server/services/motion-export-run.service");
const { chooseAudio, AudioExportError } = require("../ui/server/services/motion-export-audio.service");
const { inspectExport, checkAudioTrack } = require("../ui/server/services/motion-export-audio-check.service");
const { exportOptions, audioSourceOf } = require("../ui/server/controllers/motion-export.controller");

const fixture = createProjectFixture();
fixture.activate();
const PROTO = "audio-demo";
const protoDir = path.join(fixture.dir, "design", "prototypes", PROTO);
fs.mkdirSync(path.join(protoDir, "screens"), { recursive: true });
fs.writeFileSync(path.join(protoDir, "proto.json"), JSON.stringify({ schema: 1, id: PROTO, screens: [{ id: "home", file: "screens/home.html" }] }));
fs.writeFileSync(path.join(protoDir, "screens", "home.html"), '<div data-pid="p-1" style="width:160px;height:90px;background:#d97757">box</div>');
const DOC = { schema: "motion@1", duration: 2000, fps: 24, size: { w: 320, h: 180 }, tracks: [{ target: "p-1", keys: [{ t: 0, props: { opacity: 0 } }, { t: 2000, props: { opacity: 1 } }] }] };
fs.writeFileSync(path.join(protoDir, "screens", "home.motion.json"), JSON.stringify(DOC));
const outDir = path.join(fixture.dir, "design", "exports");
fs.mkdirSync(outDir, { recursive: true });
const SCENES = { scenes: [{ id: "a", dur: 1000, sfx: [{ t: 0, cue: "whoosh" }] }, { id: "b", dur: 1000, sfx: [{ t: 500, cue: "stamp" }] }] };

/** @type {import("node:http").Server} */ let server;
let port = 0;
test.before(async () => {
  server = require("../ui/server").createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
  port = /** @type {any} */ (server.address()).port;
});
test.after(async () => {
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(() => resolve(undefined)));
  fixture.cleanup();
});

async function hasBrowser() {
  try { const { browser } = await require("../tools/atelier-pilot/lib/browser").launchBrowser(); await browser.close(); return true; } catch { return false; }
}
const hasFfmpeg = () => spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status === 0;
/** The MP4 header stamps the creation time (second precision) in mvhd, tkhd and mdhd: zero it, so files compare by content. @param {Buffer} file */
function withoutClock(file) {
  const out = Buffer.from(file);
  for (const box of ["mvhd", "tkhd", "mdhd"]) {
    for (let at = out.indexOf(box); at >= 0; at = out.indexOf(box, at + 4)) if (out[at + 4] === 0) out.fill(0, at + 8, at + 16); // version 0: creation and modification, 4 bytes each
  }
  return out;
}
/** @param {"mp4"|"webm"} format @param {string} name @param {object} [extra] */
const spec = (format, name, extra = {}) => ({
  renderUrl: `http://127.0.0.1:${port}/api/project/${fixture.slug}/design/prototypes/${PROTO}/render/home`,
  port, doc: DOC, format, fps: 24, scale: 1, outFile: path.join(outDir, name), ...extra,
});

test("RF4 and CP-03: AAC for MP4, Opus for WebM; no AAC gives WebM with Opus, no codec gives a silent file with a warning", () => {
  const both = { aac: true, opus: true };
  assert.deepEqual(chooseAudio("mp4", { mp4: true, webm: true }, both), { format: "mp4", codec: "aac", warnings: [] });
  assert.deepEqual(chooseAudio("webm", { mp4: true, webm: true }, both), { format: "webm", codec: "opus", warnings: [] });
  const noAac = chooseAudio("mp4", { mp4: true, webm: true }, { aac: false, opus: true });
  assert.deepEqual([noAac.format, noAac.codec], ["webm", "opus"]);
  assert.match(noAac.warnings[0], /cannot encode AAC/);
  const noOpusVideo = chooseAudio("mp4", { mp4: true, webm: false }, { aac: false, opus: true });
  assert.deepEqual([noOpusVideo.format, noOpusVideo.codec], ["mp4", null]);
  const none = chooseAudio("webm", { webm: true }, { aac: false, opus: false });
  assert.deepEqual([none.format, none.codec], ["webm", null]);
  assert.match(none.warnings[0], /without sound/);
  assert.equal(chooseAudio("gif", {}, both).codec, null);
});

test("RF1: audio is an optional boolean and the other options keep their shape", () => {
  assert.deepEqual(exportOptions({ format: "mp4", audio: true }, { fps: 30 }), { format: "mp4", fps: 30, scale: 1, audio: true });
  assert.deepEqual(exportOptions({ format: "mp4", audio: false }, { fps: 30 }), { format: "mp4", fps: 30, scale: 1 });
  assert.deepEqual(exportOptions({ format: "mp4" }, { fps: 30 }), { format: "mp4", fps: 30, scale: 1 });
  assert.throws(() => exportOptions({ audio: "yes" }, { fps: 30 }), (/** @type {any} */ e) => e.status === 400 && e.code === "invalid_audio");
});

test("RF1: audio is refused with a clear error for a screen that is not a video made from scenes", () => {
  assert.throws(() => audioSourceOf(fixture.dir, PROTO, "home"), (/** @type {any} */ e) => e.status === 400 && e.code === "audio_unavailable");
});

test("RF6 and CP-06: a file without sound, or with a sound of another length, is refused when audio was requested", () => {
  assert.equal(checkAudioTrack({ videoSeconds: 2, audio: { codec: "aac", seconds: 2.03 } }, 30).ok, true);
  const mute = checkAudioTrack({ videoSeconds: 2, audio: null }, 30);
  assert.deepEqual([mute.ok, mute.code], [false, "audio_missing"]);
  assert.equal(checkAudioTrack({ videoSeconds: 2, audio: { codec: "aac", seconds: 0 } }, 30).code, "audio_missing");
  const short = checkAudioTrack({ videoSeconds: 2, audio: { codec: "aac", seconds: 1.5 } }, 30);
  assert.deepEqual([short.ok, short.code], [false, "audio_duration"]);
});

test("RF6: audio requested for a video with nothing to play is refused before the browser starts", async () => {
  let launched = false;
  await assert.rejects(
    runExport(/** @type {any} */ (spec("mp4", "x.mp4", { audio: { scenes: { scenes: [{ id: "a", dur: 1000 }] } }, launch: async () => { launched = true; throw new Error("no"); } }))),
    (/** @type {any} */ e) => e instanceof AudioExportError && e.code === "audio_empty",
  );
  assert.equal(launched, false);
});

test("CP-01: the MP4 has a video and an audio track of the same length (one frame), and the volume is on target", async (t) => {
  if (!(await hasBrowser())) return t.skip("no Chrome or Edge available");
  const result = await runExport(/** @type {any} */ (spec("mp4", "with-audio.mp4", { audio: { scenes: SCENES } })));
  const info = await inspectExport(fs.readFileSync(result.file));
  if (!result.audio?.codec) return assert.ok(result.warnings.length > 0, "no codec: a warning, not a failure");
  assert.equal(result.format, result.audio.codec === "aac" ? "mp4" : "webm");
  assert.ok(info.audio && info.audio.seconds > 0, "audio track present");
  assert.ok(Math.abs(info.audio.seconds - info.videoSeconds) <= 1 / 24 + 0.001, `audio ${info.audio.seconds} video ${info.videoSeconds}`);
  assert.ok(Math.abs(info.videoSeconds - 2) < 0.05);
  assert.ok(result.audio.lufs !== null && Math.abs(result.audio.lufs + 16) <= 1, `LUFS ${result.audio.lufs}`);
  assert.ok(result.audio.truePeakDb <= -1, `true peak ${result.audio.truePeakDb}`);
  if (!hasFfmpeg() || result.format !== "mp4") return;
  const probe = spawnSync("ffmpeg", ["-hide_banner", "-i", result.file, "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8" });
  assert.match(probe.stderr, /Stream #0:\d.*Audio: aac/);
  const lufs = Number(/I:\s+(-?[\d.]+) LUFS/.exec(probe.stderr.split("Summary:")[1] || "")?.[1]);
  assert.ok(Math.abs(lufs + 16) <= 1, `ffmpeg measured ${lufs} LUFS`);
  const summary = probe.stderr.split("Summary:")[1] || "";
  const peak = Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(summary.split("True peak:")[1] || "")?.[1]);
  assert.ok(peak <= -1, `ffmpeg measured a true peak of ${peak} dBFS after AAC`);
});

test("CP-04: without audio the export has no audio track and is the same file every time (creation time aside)", async (t) => {
  if (!(await hasBrowser())) return t.skip("no Chrome or Edge available");
  const first = await runExport(/** @type {any} */ (spec("mp4", "plain-1.mp4")));
  const second = await runExport(/** @type {any} */ (spec("mp4", "plain-2.mp4")));
  assert.equal(first.warnings.length, 0);
  assert.equal(first.audio, undefined);
  assert.equal((await inspectExport(fs.readFileSync(first.file))).audio, null);
  assert.ok(withoutClock(fs.readFileSync(first.file)).equals(withoutClock(fs.readFileSync(second.file))), "byte-identical across runs, apart from the creation time of the header");
});
