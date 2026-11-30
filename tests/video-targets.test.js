// @ts-check
// EP-28.01: publishing destinations.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { TARGETS, targetFor, isVertical, durationWarning } = require("../ui/server/services/video-targets");
const { checkRatio } = require("../ui/server/services/video-check-rules.service");
const { prepareEdit } = require("../ui/server/services/video-render-request.service");
const { renderVideo } = require("../ui/server/services/video-render.service");
const { validateVideoEdit } = require("../ui/server/services/video-schema.service");
const { resolveBinary } = require("../tools/lib/video/binaries");

const ffmpeg = resolveBinary({ name: "ffmpeg", envVar: "HARNESS_FFMPEG_PATH" }).path;
const ffprobe = resolveBinary({ name: "ffprobe", envVar: "HARNESS_FFPROBE_PATH" }).path;
const REAL = { skip: !(ffmpeg && ffprobe) && "ffmpeg is not installed" };

test("CP-01: the four destinations give size, frame rate and a suggested range; no id means Reels", () => {
  assert.deepEqual(TARGETS.map((t) => t.id), ["reels", "tiktok", "shorts", "youtube"]);
  assert.deepEqual(["reels", "tiktok", "shorts"].map((id) => targetFor(id)?.size), Array(3).fill({ w: 1080, h: 1920 }));
  assert.deepEqual(targetFor("youtube")?.size, { w: 1920, h: 1080 });
  assert.equal(targetFor(undefined)?.id, "reels");
  assert.equal(targetFor("orkut"), null);
  assert.deepEqual([isVertical({ w: 1080, h: 1920 }), isVertical({ w: 1920, h: 1080 })], [true, false]);
});

test("CP-02: a length outside the suggested range is a warning that points to the platform", () => {
  const reels = /** @type {any} */ (targetFor("reels"));
  assert.equal(durationWarning(reels, 30000), null);
  assert.match(durationWarning(reels, 5000)?.message || "", /curto para Instagram Reels/);
  assert.match(durationWarning(reels, 700000)?.message || "", /longo.*Confira o limite atual da plataforma/);
  assert.match(durationWarning(reels, 5000)?.message || "", /sugestao: 15 s a 3 min\)/);
  const tiktok = /** @type {any} */ (targetFor("tiktok"));
  assert.match(durationWarning(tiktok, 5000)?.message || "", /sugestao: 15 s a 60 s\)/, "TikTok keeps 60 s");
  assert.deepEqual(TARGETS.map((t) => [t.id, t.checkedAt]), [["reels", "2026-11-30"], ["tiktok", null], ["shorts", "2026-11-30"], ["youtube", null]], "only Reels and Shorts were checked");
});

test("CP-02b: a Reels or Shorts video of 179 s is fine and one of 181 s warns (3 min limit)", () => {
  for (const id of ["reels", "shorts"]) {
    const target = /** @type {any} */ (targetFor(id));
    assert.equal(durationWarning(target, 179000), null, `${id} 179 s`);
    assert.equal(durationWarning(target, 180000), null, `${id} 180 s is the limit itself`);
    assert.match(durationWarning(target, 181000)?.message || "", /longo para/, `${id} 181 s`);
  }
});

test("CP-03: the format accepted by the contract and the ratio check follow the destination", () => {
  const edit = { schema: "video-edit@1", fps: 30, size: { w: 1920, h: 1080 }, source: "bruto/a.mp4" };
  assert.deepEqual(validateVideoEdit(edit).errors, []);
  assert.equal(checkRatio({ width: 1920, height: 1080 }, { w: 1920, h: 1080 }).status, "ok");
  assert.match(checkRatio({ width: 1920, height: 1080 }).message, /nao e 9:16/);
  assert.match(checkRatio({ width: 1080, height: 1920 }, { w: 1920, h: 1080 }).message, /nao e 16:9/);
});

/** @param {number} seconds */
function video(seconds) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vídeo destino "));
  for (const sub of ["bruto", "trabalho", "saida"]) fs.mkdirSync(path.join(dir, sub));
  const r = spawnSync(/** @type {string} */ (ffmpeg), ["-y", "-v", "error", "-f", "lavfi", "-i", `testsrc2=size=640x360:rate=30:duration=${seconds}`, "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", path.join(dir, "bruto", "a.mp4")], { encoding: "utf8", windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
  return dir;
}

test("CP-04: an unknown destination and captions on a horizontal video are refused before anything is written", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "destino-"));
  try {
    await assert.rejects(prepareEdit(dir, { source: "bruto/a.mp4", captions: false, target: "orkut" }), (/** @type {any} */ e) => e.code === "invalid_target");
    await assert.rejects(prepareEdit(dir, { source: "bruto/a.mp4", style: "box", target: "youtube" }), (/** @type {any} */ e) => e.code === "captions_not_available_horizontal");
    assert.deepEqual(fs.readdirSync(dir), []);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("CP-05: real ffmpeg: a 16:9 render for YouTube is 1920x1080, warns about the length and passes the check", REAL, async () => {
  const dir = video(3);
  try {
    const edit = await prepareEdit(dir, { source: "bruto/a.mp4", captions: false, target: "youtube", loudnorm: false });
    assert.deepEqual(edit.size, { w: 1920, h: 1080 });
    const result = await renderVideo(dir, edit);
    assert.ok(result.warnings.some((w) => w.code === "duration_outside_target"));
    const { checkVideo } = require("../ui/server/services/video-check.service");
    const check = await checkVideo(dir);
    assert.equal(check.items.find((i) => i.id === "proporcao")?.status, "ok");
    assert.match(check.items.find((i) => i.id === "proporcao")?.message || "", /16:9/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
