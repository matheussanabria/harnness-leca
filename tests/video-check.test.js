// @ts-check
// EP-27.08: automatic check of a finished video.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const rules = require("../ui/server/services/video-check-rules.service");
const { checkVideo, checkAfterRender, captionBoxes, reportNames, hashFile } = require("../ui/server/services/video-check.service");
const { transparentPng } = require("../ui/server/services/video-compose-plan.service");
const { layerHash } = require("../ui/server/services/video-render-files.service");
const { resolveBinary, resolveBrowser } = require("../tools/lib/video/binaries");
const { renderCaptions } = require("../ui/server/services/video-captions-render.service");
const { buildCaptions } = require("../ui/server/services/video-captions-layout.service");
const { runProgram } = require("../ui/server/services/video-probe.service");

const ffmpeg = resolveBinary({ name: "ffmpeg", envVar: "HARNESS_FFMPEG_PATH" }).path;
const ffprobe = resolveBinary({ name: "ffprobe", envVar: "HARNESS_FFPROBE_PATH" }).path;
const REAL = { skip: !(ffmpeg && ffprobe) && "ffmpeg is not installed" };
/** @param {string} code */
const withCode = (code) => (/** @type {any} */ e) => e.code === code;
const box = (/** @type {Partial<import("../ui/server/services/video-check-rules.service").Box>} */ over = {}) => ({ image: "00001.png", x1: 200, x2: 880, y1: 1200, y2: 1440, ...over });

test("CP-01: duration and 9:16 are failures when wrong", () => {
  assert.equal(rules.checkDuration({ durationMs: 4050 }, 4000).status, "ok");
  assert.equal(rules.checkDuration({ durationMs: 4500 }, 4000).status, "fail");
  assert.equal(rules.checkRatio({ width: 1080, height: 1920 }).status, "ok");
  assert.equal(rules.checkRatio({ width: 1920, height: 1080 }).status, "fail");
});

test("CP-02: loudness and frozen frames ask for a look", () => {
  assert.equal(rules.checkLoudness(-16.4).status, "ok");
  assert.deepEqual([-25, -70, null].map((v) => rules.checkLoudness(v).status), ["warn", "warn", "warn"]);
  assert.equal(rules.checkFreezes([]).status, "ok");
  assert.match(rules.checkFreezes([{ startMs: 1000, durationMs: 3000 }]).message, /1\.0 s \(3\.0 s\)/);
});

test("CP-03: a caption outside the safe area or cut at the edge fails", () => {
  assert.equal(rules.checkCaptionBoxes([box()]).status, "ok");
  assert.match(rules.checkCaptionBoxes([box({ y2: 1700 })]).message, /zona segura/);
  assert.match(rules.checkCaptionBoxes([box({ x1: 0 })]).message, /cortado/);
  assert.deepEqual([rules.checkCaptionBoxes([]).status, rules.checkCaptionBoxes(null).status], ["ok", "warn"]);
});

test("CP-04: the report shows each failure with its reason", () => {
  const items = [rules.checkRatio({ width: 1920, height: 1080 }), rules.checkLoudness(-16)];
  const status = rules.overallStatus(items);
  assert.equal(status, "failed");
  const text = rules.toMarkdown({ output: "saida/final.mp4", sheet: "folha-contato.jpg", status, items });
  assert.match(text, /REPROVADO/);
  assert.match(text, /\| proporcao \| falha \| .*nao e 9:16/);
  assert.deepEqual(reportNames("saida/final-3.mp4"), { markdown: "saida/conferencia-3.md", json: "saida/conferencia-3.json", sheet: "saida/folha-contato-3.jpg" });
  assert.throws(() => reportNames("bruto/a.mp4"), withCode("invalid_output"));
});

/** @param {string} dir @param {string[]} args */
function make(dir, args) {
  const r = spawnSync(/** @type {string} */ (ffmpeg), ["-y", "-v", "error", ...args], { cwd: dir, encoding: "utf8", windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
}
/** @param {{ captions: boolean }} options a video folder with one 4 s rendered output and its render.json */
function rendered({ captions }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vídeo conferência "));
  for (const sub of ["saida", "trabalho/legenda"]) fs.mkdirSync(path.join(dir, sub), { recursive: true });
  make(dir, ["-f", "lavfi", "-i", "testsrc2=size=1080x1920:rate=30:duration=4", "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000:duration=4", "-af", "loudnorm=I=-16", "-ar", "48000", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", "saida/final.mp4"]);
  fs.writeFileSync(path.join(dir, "trabalho", "render.json"), JSON.stringify({ output: "saida/final.mp4", durationMs: 4000, captions }));
  return dir;
}

test("CP-05: real ffmpeg: a good video gets a report, a contact sheet and its hash", REAL, async () => {
  const dir = rendered({ captions: false });
  try {
    const result = await checkVideo(dir);
    assert.deepEqual(result.items.map((i) => `${i.id}:${i.status}`).filter((s) => !s.startsWith("volume")), ["duracao:ok", "proporcao:ok", "quadros_congelados:ok", "legenda:ok"]);
    assert.match(result.items.find((i) => i.id === "volume")?.message || "", /LUFS/);
    assert.equal(result.sha256, hashFile(path.join(dir, "saida", "final.mp4")));
    assert.ok(fs.statSync(path.join(dir, "saida", "folha-contato.jpg")).size > 1000);
    assert.match(fs.readFileSync(path.join(dir, "saida", "conferencia.md"), "utf8"), /Conferencia de saida\/final\.mp4/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("CP-06: real ffmpeg: frozen picture and a caption below the safe area are found", REAL, async () => {
  const dir = rendered({ captions: true });
  try {
    make(dir, ["-f", "lavfi", "-i", "color=black:size=1080x1920:rate=30:duration=4", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "saida/final.mp4"]);
    make(dir, ["-f", "lavfi", "-i", "color=black@0.0:size=1080x1920,format=rgba,drawbox=x=300:y=1700:w=400:h=100:color=white@1:t=fill:replace=1", "-frames:v", "1", "trabalho/legenda/00000.png"]);
    fs.writeFileSync(path.join(dir, "trabalho", "legenda", "estados.json"), JSON.stringify({ items: [{ image: "00000.png" }, { image: null }] }));
    const pin = () => fs.writeFileSync(path.join(dir, "trabalho", "render.json"), JSON.stringify({ output: "saida/final.mp4", durationMs: 4000, captions: true, captionsHash: layerHash(path.join(dir, "trabalho", "legenda")) }));
    pin();
    const result = await checkVideo(dir);
    const of = (/** @type {string} */ id) => result.items.find((i) => i.id === id);
    assert.equal(result.status, "failed");
    assert.equal(of("quadros_congelados")?.status, "warn");
    assert.match(of("legenda")?.message || "", /zona segura/);
    assert.equal(of("volume")?.message, "O video nao tem som.");
    fs.writeFileSync(path.join(dir, "trabalho", "legenda", "00000.png"), transparentPng(1080, 1920));
    pin();
    assert.equal((await checkVideo(dir)).items.find((i) => i.id === "legenda")?.status, "ok");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("CP-07: nothing to check is an error with a code", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "conferencia-"));
  try {
    await assert.rejects(checkVideo(dir), withCode("no_output"));
    await assert.rejects(checkVideo(dir, { output: "saida/final.mp4" }), withCode("file_not_found"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("CP-08: a check that cannot run keeps the video and is reported, without absolute paths", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "conferencia-"));
  try {
    const check = await checkAfterRender(dir, "saida/final.mp4");
    assert.deepEqual([check.status, check.report, check.problems[0].status], ["error", null, "fail"]);
    assert.ok(!check.problems[0].message.includes(dir));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

const REAL_CAPTIONS = { skip: !(ffmpeg && resolveBrowser().found && process.platform === "win32") && "needs ffmpeg and Windows with Chrome or Edge" };

test("CP-09: the widest line of every caption style stays inside the safe area, highlight included", REAL_CAPTIONS, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "legenda larga "));
  try {
    const text = "Este vídeo mostra como o"; // the first page that failed the check with the box style
    const words = text.split(" ").map((t, i) => ({ text: t, startMs: i * 500, endMs: i * 500 + 400 }));
    for (const preset of ["yellow", "box", "band"]) {
      const captions = buildCaptions(words, { language: "pt", style: { preset } });
      await renderCaptions({ captions, durationMs: 3000, fps: 30, size: { w: 1080, h: 1920 }, outDir: path.join(dir, "trabalho", "legenda") });
      const boxes = await captionBoxes(dir, /** @type {string} */ (ffmpeg), runProgram);
      assert.ok(boxes && boxes.length >= 5);
      assert.deepEqual([preset, rules.checkCaptionBoxes(boxes).status], [preset, "ok"], JSON.stringify(boxes));
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
