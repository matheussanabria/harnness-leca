// @ts-check
// EP-27.09: agent tools of a recorded video and the human approval.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { removeRange, restoreRange, outputToSource } = require("../ui/server/services/video-tools-ranges.service");
const { executeVideoTool, VIDEO_TOOL_DEFINITIONS } = require("../ui/server/services/video-tools.service");
const { approve, isApproved } = require("../ui/server/services/video-approval.service");
const { hashFile } = require("../ui/server/services/video-check.service");
const { buildCaptions } = require("../ui/server/services/video-captions-layout.service");
const { resolveBinary } = require("../tools/lib/video/binaries");

const ffmpeg = resolveBinary({ name: "ffmpeg", envVar: "HARNESS_FFMPEG_PATH" }).path;
const ffprobe = resolveBinary({ name: "ffprobe", envVar: "HARNESS_FFPROBE_PATH" }).path;
const REAL = { skip: !(ffmpeg && ffprobe) && "ffmpeg is not installed" };
/** @param {string} code */
const withCode = (code) => (/** @type {any} */ e) => e.code === code;
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), "vídeo ferramentas "));
const clean = (/** @type {string} */ dir) => fs.rmSync(dir, { recursive: true, force: true });
const read = (/** @type {string} */ dir, /** @type {string} */ file) => JSON.parse(fs.readFileSync(path.join(dir, "trabalho", file), "utf8"));
const r = (/** @type {number} */ from, /** @type {number} */ to) => ({ from, to });

test("CP-01: removing, restoring and reading a stretch of the finished video", () => {
  const keep = [r(0, 2000), r(4000, 6000)];
  assert.deepEqual(removeRange(keep, r(500, 4500)), [r(0, 500), r(4500, 6000)]);
  assert.deepEqual(restoreRange(keep, r(2000, 4000)), [r(0, 6000)]);
  assert.deepEqual(restoreRange(keep, r(2500, 3000)), [r(0, 2000), r(2500, 3000), r(4000, 6000)]);
  assert.deepEqual(outputToSource(keep, r(1500, 2500)), [r(1500, 2000), r(4000, 4500)]);
});

test("CP-02: unknown tools and properties outside the list are refused", async () => {
  assert.deepEqual(VIDEO_TOOL_DEFINITIONS.map((d) => d.name), ["video_write_edit", "video_set_cut"]);
  const dir = temp();
  try {
    assert.equal((await executeVideoTool("video_publish", {}, { dir })).code, "unknown_tool");
    assert.equal((await executeVideoTool("video_set_cut", { action: "remove", fromMs: 0, toMs: 1, ffmpeg: "x" }, { dir })).code, "invalid_args");
    const doc = { schema: "video-edit@1", fps: 30, size: { w: 1080, h: 1920 }, source: "bruto/a.mp4", filter: "drawtext" };
    const refused = /** @type {any} */ (await executeVideoTool("video_write_edit", { doc }, { dir }));
    assert.deepEqual([refused.code, refused.errors[0].path], ["invalid_edit", "filter"]);
    assert.equal(fs.existsSync(path.join(dir, "trabalho")), false, "nothing was written");
  } finally {
    clean(dir);
  }
});

/** A 6 s source with transcription, captions and a first video-edit.json. */
function video() {
  const dir = temp();
  for (const sub of ["bruto", "trabalho"]) fs.mkdirSync(path.join(dir, sub));
  const made = spawnSync(/** @type {string} */ (ffmpeg), ["-y", "-v", "error", "-f", "lavfi", "-i", "color=black:size=270x480:rate=30:duration=6", "-c:v", "libx264", "-pix_fmt", "yuv420p", path.join(dir, "bruto", "a.mp4")], { encoding: "utf8", windowsHide: true });
  assert.equal(made.status, 0, made.stderr);
  const words = [{ text: "um", startMs: 500, endMs: 900 }, { text: "dois", startMs: 2500, endMs: 2900 }, { text: "tres", startMs: 4500, endMs: 4900 }];
  const write = (/** @type {string} */ f, /** @type {object} */ d) => fs.writeFileSync(path.join(dir, "trabalho", f), JSON.stringify(d));
  write("transcricao.json", { source: "bruto/a.mp4", language: "pt", words });
  write("captions.json", buildCaptions(words, { language: "pt", style: { preset: "box" } }));
  write("video-edit.json", { schema: "video-edit@1", fps: 30, size: { w: 1080, h: 1920 }, source: "bruto/a.mp4", captions: { mode: "word", file: "trabalho/captions.json" } });
  return dir;
}
const texts = (/** @type {string} */ dir) => read(dir, "captions.json").words.map((/** @type {any} */ x) => `${x.text}@${x.startMs}`);

test("CP-03: real source: a cut changes the contract and the captions follow, keeping the style", REAL, async () => {
  const dir = video();
  try {
    const result = /** @type {any} */ (await executeVideoTool("video_set_cut", { action: "remove", fromMs: 2000, toMs: 4000 }, { dir }));
    assert.deepEqual([result.ok, result.changed, result.outputMs, result.needsRender], [true, true, 4000, true]);
    assert.deepEqual(read(dir, "video-edit.json").cuts, { mode: "manual", keep: [r(0, 2000), r(4000, 6000)] });
    assert.deepEqual(texts(dir), ["um@500", "tres@2500"]);
    assert.equal(read(dir, "captions.json").style.preset, "box");
    await executeVideoTool("video_set_cut", { action: "remove", fromMs: 2000, toMs: 3000, timeline: "output" }, { dir });
    assert.deepEqual(read(dir, "video-edit.json").cuts.keep, [r(0, 2000), r(5000, 6000)]);
    await executeVideoTool("video_set_cut", { action: "restore", fromMs: 2000, toMs: 5000 }, { dir });
    assert.deepEqual(texts(dir), ["um@500", "dois@2500", "tres@4500"]);
    const same = /** @type {any} */ (await executeVideoTool("video_set_cut", { action: "restore", fromMs: 0, toMs: 1000 }, { dir }));
    assert.deepEqual([same.changed, same.needsRender], [false, false]);
  } finally {
    clean(dir);
  }
});

test("CP-04: real source: a refused adjustment leaves both files as they were", REAL, async () => {
  const dir = video();
  try {
    const before = [read(dir, "video-edit.json"), read(dir, "captions.json")];
    const code = async (/** @type {object} */ args) => (await executeVideoTool("video_set_cut", args, { dir })).code;
    assert.equal(await code({ action: "remove", fromMs: 0, toMs: 6000 }), "empty_output");
    assert.equal(await code({ action: "remove", fromMs: 0, toMs: 5500 }), "no_speech_left");
    assert.equal(await code({ action: "restore", fromMs: 0, toMs: 100, timeline: "output" }), "invalid_timeline");
    assert.equal(await code({ action: "remove", fromMs: 500, toMs: 100 }), "invalid_range");
    assert.deepEqual([read(dir, "video-edit.json"), read(dir, "captions.json")], before);
    const doc = { ...before[0], cuts: { mode: "manual", keep: [r(0, 9000)] } };
    assert.equal((await executeVideoTool("video_write_edit", { doc }, { dir })).code, "invalid_edit");
  } finally {
    clean(dir);
  }
});

test("CP-05: only a checked, unchanged and not failed video is approved", () => {
  const dir = temp();
  try {
    fs.mkdirSync(path.join(dir, "saida"));
    const file = path.join(dir, "saida", "final.mp4");
    fs.writeFileSync(file, "video");
    assert.throws(() => approve(dir, "saida/final.mp4", { by: "ana" }), withCode("not_checked"));
    const check = (/** @type {string} */ status) => fs.writeFileSync(path.join(dir, "saida", "conferencia.json"), JSON.stringify({ output: "saida/final.mp4", sha256: hashFile(file), status }));
    check("failed");
    assert.throws(() => approve(dir, "saida/final.mp4", { by: "ana" }), withCode("check_failed"));
    check("attention");
    assert.equal(isApproved(dir, "saida/final.mp4"), false);
    assert.equal(approve(dir, "saida/final.mp4", { by: "ana" }).approvedBy, "ana");
    assert.equal(isApproved(dir, "saida/final.mp4"), true);
    fs.writeFileSync(file, "outro video");
    assert.equal(isApproved(dir, "saida/final.mp4"), false);
    assert.throws(() => approve(dir, "saida/final.mp4", { by: "ana" }), withCode("changed_after_check"));
  } finally {
    clean(dir);
  }
});

test("CP-06: the approval command refuses to run without an interactive terminal", () => {
  const run = spawnSync(process.execPath, [path.join(__dirname, "..", "tools", "video-approve.js"), "p", "v"], { input: "APROVAR\n", encoding: "utf8", windowsHide: true });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /interactive_required/);
});
