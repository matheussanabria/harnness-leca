// @ts-check
// EP-27: regressions of the findings of the code review of 2026-11-28.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { remapWords, snapSegments } = require("../ui/server/services/video-timeline.service");
const { renderVideo } = require("../ui/server/services/video-render.service");
const { prepareEdit } = require("../ui/server/services/video-render-request.service");
const { executeVideoTool } = require("../ui/server/services/video-tools.service");
const { readRenderOptions, layerHash } = require("../ui/server/services/video-render-files.service");
const { checkAfterRender, checkVideo } = require("../ui/server/services/video-check.service");
const { createVideoQueue } = require("../ui/server/services/video-queue.service");
const { probeFile } = require("../ui/server/services/video-probe.service");
const { maxOutputMs } = require("../tools/lib/video/limits");
const { resolveBinary } = require("../tools/lib/video/binaries");

const ffmpeg = resolveBinary({ name: "ffmpeg", envVar: "HARNESS_FFMPEG_PATH" }).path;
const ffprobe = resolveBinary({ name: "ffprobe", envVar: "HARNESS_FFPROBE_PATH" }).path;
const REAL = { skip: !(ffmpeg && ffprobe) && "ffmpeg is not installed" };
const w = (/** @type {string} */ text, /** @type {number} */ startMs, /** @type {number} */ endMs) => ({ text, startMs, endMs });

/** A video folder with one source of the given length and a transcription. */
function video(seconds = 6, extra = /** @type {string[]} */ ([])) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vídeo revisão "));
  for (const sub of ["bruto", "trabalho", "saida"]) fs.mkdirSync(path.join(dir, sub));
  const r = spawnSync(/** @type {string} */ (ffmpeg), ["-y", "-v", "error", "-f", "lavfi", "-i", `color=black:size=270x480:rate=30:duration=${seconds}`, ...extra, "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", path.join(dir, "bruto", "a.mp4")], { encoding: "utf8", windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
  fs.writeFileSync(path.join(dir, "trabalho", "transcricao.json"), JSON.stringify({ source: "bruto/a.mp4", language: "pt", words: [w("um", 500, 900), w("dois", 2500, 2900), w("tres", 4500, 4900)] }));
  return dir;
}
const clean = (/** @type {string} */ dir) => fs.rmSync(dir, { recursive: true, force: true });
const read = (/** @type {string} */ dir, /** @type {string} */ f) => JSON.parse(fs.readFileSync(path.join(dir, "trabalho", f), "utf8"));
const base = { schema: "video-edit@1", fps: 30, size: { w: 1080, h: 1920 }, source: "bruto/a.mp4" };

test("review: a short word inside a longer one is not lost", () => {
  const segments = snapSegments([{ from: 0, to: 1000 }, { from: 2000, to: 3000 }], 30, 3000);
  assert.deepEqual(remapWords([w("longa", 0, 3000), w("curta", 100, 200)], segments, 30), [w("curta", 100, 200)]);
});

test("review: the duration limit is configurable and capped", () => {
  assert.deepEqual([maxOutputMs({}), maxOutputMs({ HARNESS_VIDEO_MAX_DURATION_S: "600" }), maxOutputMs({ HARNESS_VIDEO_MAX_DURATION_S: "999999" })], [1800000, 600000, 21600000]);
});

test("review: more than 100 kept segments render with real ffmpeg", REAL, async () => {
  const dir = video(15);
  try {
    const keep = Array.from({ length: 150 }, (_, i) => ({ from: i * 100, to: i * 100 + 67 }));
    const result = await renderVideo(dir, { ...base, cuts: { mode: "manual", keep } });
    assert.equal(result.frames, 300);
  } finally { clean(dir); }
});

test("review: non-square pixels are not stretched", REAL, async () => {
  const dir = video(1, ["-vf", "negate,drawbox=x=0:y=0:w=iw:h=ih:t=12:color=black,setsar=2/1"]); // white 270x480 with a black edge, shown as 540x480
  try {
    await renderVideo(dir, { ...base, fit: "contain" }, { loudnorm: false });
    const output = path.join(dir, "saida", "final.mp4");
    // 540x480 inside 1080x1920 keeps 1080x960, so the black edge of the picture sits at y 480 (stretched, it would be at y 0).
    const grey = (/** @type {number} */ y) => spawnSync(/** @type {string} */ (ffmpeg), ["-v", "error", "-i", output, "-vf", `crop=200:12:440:${y},scale=1:1:flags=area`, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "gray", "-"], { windowsHide: true }).stdout[0];
    assert.ok(grey(486) < 60, `edge of the picture: ${grey(486)}`);
    assert.ok(grey(600) > 200, `inside the picture: ${grey(600)}`);
    assert.equal((await probeFile(output)).probe.width, 1080);
  } finally { clean(dir); }
});

test("review: a refused request leaves the last good files, and the loudness choice is remembered", REAL, async () => {
  const dir = video();
  try {
    await prepareEdit(dir, { source: "bruto/a.mp4", style: "box", loudnorm: false });
    const before = [read(dir, "video-edit.json"), read(dir, "captions.json"), readRenderOptions(dir)];
    assert.deepEqual(before[2], { loudnorm: false, target: "reels" });
    for (const bad of [{ fps: 25 }, { fit: "stretch" }, { keep: [{ from: 5000, to: 6000 }, { from: 0, to: 2000 }] }, { music: "imagens/nao.mp3" }]) {
      await assert.rejects(prepareEdit(dir, { source: "bruto/a.mp4", style: "yellow", ...bad }));
    }
    assert.deepEqual([read(dir, "video-edit.json"), read(dir, "captions.json"), readRenderOptions(dir)], before);
  } finally { clean(dir); }
});

test("review: writing an edit with new cuts moves the captions with it", REAL, async () => {
  const dir = video();
  try {
    const edit = await prepareEdit(dir, { source: "bruto/a.mp4", style: "box" });
    const doc = { ...edit, cuts: { mode: "manual", keep: [{ from: 2000, to: 6000 }] } };
    assert.equal((await executeVideoTool("video_write_edit", { doc }, { dir })).ok, true);
    assert.deepEqual(read(dir, "captions.json").words.map((/** @type {any} */ x) => `${x.text}@${x.startMs}`), ["dois@500", "tres@2500"]);
  } finally { clean(dir); }
});

test("review: output times follow the frame grid and a cut can bring a long edit under the limit", REAL, async () => {
  const dir = video(120);
  try {
    const keep = Array.from({ length: 60 }, (_, i) => ({ from: i * 2000 + 16, to: i * 2000 + 1050 }));
    fs.writeFileSync(path.join(dir, "trabalho", "video-edit.json"), JSON.stringify({ ...base, cuts: { mode: "manual", keep } }));
    process.env.HARNESS_VIDEO_MAX_DURATION_S = "30";
    const result = /** @type {any} */ (await executeVideoTool("video_set_cut", { action: "remove", fromMs: 20000, toMs: 63900, timeline: "output" }, { dir }));
    assert.deepEqual([result.ok, result.changed], [true, true], JSON.stringify(result));
  } finally {
    delete process.env.HARNESS_VIDEO_MAX_DURATION_S;
    clean(dir);
  }
});

test("review: cancel reaches the check and a cancelled job never ends as done", async () => {
  const queue = createVideoQueue({ run: async () => ({ output: "saida/final.mp4" }) });
  const job = queue.enqueue({ slug: "demo", videoId: "v", spec: {} });
  queue.cancel(job.id);
  await queue.settled(job.id);
  assert.equal(job.status, "cancelled");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cancelado-"));
  try {
    fs.mkdirSync(path.join(dir, "saida"));
    fs.writeFileSync(path.join(dir, "saida", "final.mp4"), "x");
    const abort = new AbortController();
    abort.abort("cancelled");
    await assert.rejects(checkAfterRender(dir, "saida/final.mp4", { signal: abort.signal }));
  } finally { clean(dir); }
});

test("review: the check ignores a caption layer that is not the one of the output", REAL, async () => {
  const dir = video(1);
  try {
    await renderVideo(dir, base, { loudnorm: false });
    const layer = path.join(dir, "trabalho", "legenda");
    fs.mkdirSync(layer);
    fs.writeFileSync(path.join(layer, "estados.json"), '{"items":[]}');
    const report = { ...read(dir, "render.json"), captions: true, captionsHash: layerHash(layer) };
    fs.writeFileSync(path.join(dir, "trabalho", "render.json"), JSON.stringify(report));
    const of = async () => (await checkVideo(dir)).items.find((i) => i.id === "legenda")?.status;
    assert.equal(await of(), "ok");
    fs.writeFileSync(path.join(layer, "00000.png"), "outra camada");
    assert.equal(await of(), "warn");
  } finally { clean(dir); }
});
