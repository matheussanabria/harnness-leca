// @ts-check
// EP-28.05: batch of clips from one source: the request of a clip, the runner (fake render and check, no ffmpeg),
// approval per file and migration 029. The probe is replaced before anything that uses it is loaded.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");

const probeModule = require("../ui/server/services/video-probe.service");
probeModule.probeVideo = async () => ({ probe: { durationMs: 600000, width: 1920, height: 1080, hasAudio: true }, warnings: [], file: "" });
const { prepareEdit } = require("../ui/server/services/video-render-request.service");
const { renderVideo, RenderError } = require("../ui/server/services/video-render.service");
const batch = require("../ui/server/services/video-batch.service");
const { runBatchJob, seam } = require("../ui/server/services/video-batch-job.service");
const { reportNames, hashFile } = require("../ui/server/services/video-check.service");
const { approve, isApproved } = require("../ui/server/services/video-approval.service");
const { openDatabase } = require("../ui/server/db/connection");
const { migrate, listMigrations, MIGRATIONS_DIR } = require("../ui/server/db/migrate");

const word = (/** @type {string} */ text, /** @type {number} */ startMs, /** @type {number} */ endMs) => ({ text, startMs, endMs });
const clip = (/** @type {any} */ over = {}) => ({ id: "c1", title: "Helicóptero cai!", target: "reels", startMs: 60000, endMs: 100000, ...over });

/** A video folder with a transcription, plus an optional clip list and approved batch. */
function videoFolder() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness lote "));
  fs.mkdirSync(path.join(dir, "trabalho"), { recursive: true });
  fs.mkdirSync(path.join(dir, "bruto"));
  fs.writeFileSync(path.join(dir, "bruto", "live.mp4"), "x");
  const words = [word("antes", 1000, 1400), word("ola", 61000, 61500), word("mundo", 62000, 62500), word("fora", 120000, 120400)];
  fs.writeFileSync(path.join(dir, "trabalho", "transcricao.json"), JSON.stringify({ source: "bruto/live.mp4", language: "pt", words }));
  return dir;
}

/** @param {string} dir @param {any[]} clips */
const approveBatch = (dir, clips) => batch.writeBatch(dir, batch.newBatch(clips, { rev: 1, by: "ana", at: "2026-11-30T10:00:00.000Z" }));
const read = (/** @type {string} */ dir, /** @type {string} */ rel) => JSON.parse(fs.readFileSync(path.join(dir, rel), "utf8"));
const items = (/** @type {string} */ dir) => /** @type {any[]} */ (batch.readBatch(dir)?.items);

/** Fake render: publishes a small file in the folder it was told to use. @param {any[]} calls */
function fakes(calls, { failOn = "", wait = async (/** @type {string} */ _id) => {} } = {}) {
  seam.prepareEdit = /** @type {any} */ (async (/** @type {string} */ _dir, /** @type {any} */ request) => ({ request }));
  seam.renderVideo = /** @type {any} */ (async (/** @type {string} */ dir, /** @type {any} */ edit, /** @type {any} */ options) => {
    const id = options.outputDir.split("/").pop();
    calls.push({ outputDir: options.outputDir, keep: edit.request.keep, target: edit.request.target });
    await wait(id);
    if (failOn && id.startsWith(`${failOn}-`)) throw new RenderError("ffmpeg_failed", `O ffmpeg falhou em ${dir}`);
    const out = path.join(dir, ...options.outputDir.split("/"));
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, "final.mp4"), `video ${id}`);
    options.onProgress({ step: "compose", percent: 100 });
    return { output: `${options.outputDir}/final.mp4`, durationMs: 40000 };
  });
  seam.checkAfterRender = /** @type {any} */ (async (/** @type {string} */ dir, /** @type {string} */ output) => {
    const names = reportNames(output);
    fs.writeFileSync(path.join(dir, ...names.markdown.split("/")), "# conferencia");
    fs.writeFileSync(path.join(dir, ...names.sheet.split("/")), "jpg");
    return { status: "ok", report: names.markdown, sheet: names.sheet, problems: [] };
  });
}

const run = (/** @type {string} */ dir, /** @type {any[]} */ clips, /** @type {AbortSignal} */ signal = new AbortController().signal, /** @type {any[]} */ progress = []) =>
  runBatchJob({ id: "job1", spec: { dir, kind: "clips", request: { source: "bruto/live.mp4", clips } } }, { signal, onProgress: (p) => progress.push(p) });

test("CP-01: an accepted clip of 40 s for Reels becomes a valid video-edit@1 with the stretch and the destination", async () => {
  const dir = videoFolder();
  try {
    const edit = await prepareEdit(dir, batch.clipRequest(clip(), "bruto/live.mp4"));
    assert.equal(edit.schema, "video-edit@1");
    assert.deepEqual(edit.cuts, { mode: "manual", keep: [{ from: 60000, to: 100000 }] });
    assert.deepEqual(edit.size, { w: 1080, h: 1920 });
    assert.equal(require("../ui/server/services/video-render-files.service").readRenderOptions(dir).target, "reels");
    assert.equal(edit.source, "bruto/live.mp4");
  } finally { removeDir(dir); }
});

test("CP-02: the captions use the words already transcribed in the stretch, remapped, with no new transcription", async () => {
  const dir = videoFolder();
  try {
    const before = fs.readFileSync(path.join(dir, "trabalho", "transcricao.json"), "utf8");
    await prepareEdit(dir, batch.clipRequest(clip(), "bruto/live.mp4"));
    const words = read(dir, "trabalho/captions.json").words.map((/** @type {any} */ w) => `${w.text}@${w.startMs}`);
    assert.deepEqual(words, ["ola@1000", "mundo@2000"]);
    assert.equal(fs.readFileSync(path.join(dir, "trabalho", "transcricao.json"), "utf8"), before);
  } finally { removeDir(dir); }
});

test("CP-03: three accepted clips give each its MP4 and its check in saida/recortes/<folder>/", async () => {
  const dir = videoFolder();
  try {
    const clips = [clip({ id: "c1", title: "Helicóptero cai" }), clip({ id: "c2", title: "" }), clip({ id: "c3", title: "A".repeat(80) })];
    approveBatch(dir, clips);
    const calls = []; fakes(calls);
    const progress = [];
    await run(dir, clips, undefined, progress);
    const list = items(dir);
    assert.deepEqual(list.map((i) => i.status), ["done", "done", "done"]);
    assert.deepEqual(list.map((i) => i.folder), ["c1-helicoptero-cai", "c2", `c3-${"a".repeat(40)}`]);
    for (const item of list) {
      const base = `saida/recortes/${item.folder}`;
      assert.equal(item.output, `${base}/final.mp4`);
      assert.ok(fs.existsSync(path.join(dir, base, "final.mp4")) && fs.existsSync(path.join(dir, base, "conferencia.md")) && fs.existsSync(path.join(dir, base, "folha-contato.jpg")));
      assert.equal(item.check.status, "ok");
    }
    assert.equal(batch.readBatch(dir)?.jobId, "job1");
    assert.deepEqual(progress.map((p) => p.step).filter((s, i, a) => a.indexOf(s) === i), ["recorte 1 de 3", "recorte 2 de 3", "recorte 3 de 3"]);
    assert.ok(progress.every((p) => p.percent >= 0 && p.percent <= 99));
  } finally { removeDir(dir); }
});

test("CP-04: the second of three clips fails and the first and the third still finish", async () => {
  const dir = videoFolder();
  try {
    const clips = [clip({ id: "c1" }), clip({ id: "c2", title: "Falha" }), clip({ id: "c3" })];
    approveBatch(dir, clips);
    fakes([], { failOn: "c2" });
    const summary = await run(dir, clips);
    const list = items(dir);
    assert.deepEqual(list.map((i) => i.status), ["done", "error", "done"]);
    assert.equal(list[1].code, "ffmpeg_failed");
    assert.ok(list[1].error.startsWith("O ffmpeg falhou") && !list[1].error.includes(dir), "the reason has no absolute path");
    assert.equal(list[1].output, null);
    assert.deepEqual(summary, { done: 2, error: 1, cancelled: 0 });
  } finally { removeDir(dir); }
});

test("CP-05: cancelling in the second clip stops it, cancels the rest and leaves no partial file", async () => {
  const dir = videoFolder();
  try {
    const clips = [clip({ id: "c1" }), clip({ id: "c2", title: "Meio" }), clip({ id: "c3" })];
    approveBatch(dir, clips);
    const controller = new AbortController();
    const calls = [];
    // The second render writes a half-done file and waits for the cancel, as ffmpeg does; the real one removes it.
    fakes(calls, {
      wait: async (id) => {
        if (!id.startsWith("c2-")) return;
        const folder = path.join(dir, "saida", "recortes", id);
        fs.mkdirSync(folder, { recursive: true });
        fs.writeFileSync(path.join(folder, "render-1.tmp"), "half");
        controller.abort("cancelled");
        fs.unlinkSync(path.join(folder, "render-1.tmp"));
        throw new RenderError("cancelled", "Render cancelado.");
      },
    });
    await run(dir, clips, controller.signal);
    assert.deepEqual(items(dir).map((i) => i.status), ["done", "cancelled", "cancelled"]);
    assert.equal(calls.length, 2, "the third clip never started");
    const left = fs.readdirSync(path.join(dir, "saida", "recortes"), { recursive: true }).map(String);
    assert.ok(!left.some((n) => n.endsWith(".tmp")), "no temp file");
    assert.ok(left.includes(path.join("c1-helicoptero-cai", "final.mp4")) && !left.some((n) => n.startsWith("c2") && n.endsWith("final.mp4")));
  } finally { removeDir(dir); }
});

test("CP-07: pending suggestions stay out: only the accepted clips are planned and rendered", async () => {
  const dir = videoFolder();
  try {
    const mk = (/** @type {string} */ id, /** @type {string} */ state) => ({ id, origin: "manual", state, startMs: 1000, endMs: 41000, target: "reels", title: id });
    fs.writeFileSync(path.join(dir, "trabalho", "recortes.json"), JSON.stringify({ schema: "video-clips@1", source: "bruto/live.mp4", rev: 4, items: [mk("c1", "accepted"), mk("c2", "pending"), mk("c3", "accepted")] }));
    const plan = batch.planBatch(dir, 4);
    assert.deepEqual(plan.clips.map((c) => c.id), ["c1", "c3"]);
    approveBatch(dir, plan.clips);
    const calls = []; fakes(calls);
    await run(dir, plan.clips);
    assert.deepEqual(calls.map((c) => c.outputDir), ["saida/recortes/c1-c1", "saida/recortes/c3-c3"]);
    assert.deepEqual(items(dir).map((i) => i.clipId), ["c1", "c3"]);
  } finally { removeDir(dir); }
});

test("CP-08: approving the first clip leaves the second unapproved, bound to the hash of its file", () => {
  const dir = videoFolder();
  try {
    const outputs = ["saida/recortes/c1-um/final.mp4", "saida/recortes/c2-conferencia-dois/final.mp4"];
    for (const output of outputs) {
      const names = reportNames(output);
      fs.mkdirSync(path.dirname(path.join(dir, output)), { recursive: true });
      fs.writeFileSync(path.join(dir, output), `bytes de ${output}`);
      const report = { schema: "video-check@1", output, sha256: hashFile(path.join(dir, output)), status: "ok", items: [], sheet: "folha-contato.jpg", checkedAt: "2026-11-30T10:00:00.000Z" };
      fs.writeFileSync(path.join(dir, names.json), JSON.stringify(report));
    }
    const doc = approve(dir, outputs[0], { by: "ana" });
    assert.equal(doc.output, outputs[0]);
    assert.ok(isApproved(dir, outputs[0]));
    assert.equal(isApproved(dir, outputs[1]), false);
    assert.ok(fs.existsSync(path.join(dir, "saida/recortes/c1-um/aprovacao.json")), "the record sits next to its video");
    assert.ok(!fs.existsSync(path.join(dir, "saida/recortes/c2-conferencia-dois/aprovacao.json")), "a folder with the word conferencia keeps its name");
    fs.writeFileSync(path.join(dir, outputs[0]), "mudou");
    assert.equal(isApproved(dir, outputs[0]), false, "a changed file is no longer approved");
    approve(dir, outputs[1], { by: "ana" });
    assert.ok(fs.existsSync(path.join(dir, "saida/recortes/c2-conferencia-dois/aprovacao.json")));
  } finally { removeDir(dir); }
});

test("renderVideo refuses an output folder outside saida/ and saida/recortes/<folder>", async () => {
  for (const outputDir of ["saida/../trabalho", "saida/recortes/a/b", "bruto", "saida/recortes/a.b", "/saida", "saida\\x"]) {
    await assert.rejects(renderVideo("/x", { schema: "video-edit@1", fps: 30, size: { w: 1080, h: 1920 }, source: "bruto/a.mp4" }, { outputDir, ffmpeg: "x" }), (/** @type {any} */ e) => e.code === "invalid_output_dir" || e.code === "invalid_edit");
  }
  assert.throws(() => reportNames("saida/recortes/../final.mp4"), (/** @type {any} */ e) => e.code === "invalid_output");
  assert.throws(() => reportNames("saida/recortes/a/b/final.mp4"), (/** @type {any} */ e) => e.code === "invalid_output");
  assert.deepEqual(reportNames("saida/recortes/c1-x/final-2.mp4"), { markdown: "saida/recortes/c1-x/conferencia-2.md", json: "saida/recortes/c1-x/conferencia-2.json", sheet: "saida/recortes/c1-x/folha-contato-2.jpg" });
});

test("CP-09: migration 029 keeps the jobs written after 028 and the table accepts the kind clips", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "migr "));
  const db = openDatabase({ path: ":memory:", migrate: false });
  try {
    for (const m of listMigrations(MIGRATIONS_DIR).filter((x) => x.number <= 28)) {
      fs.writeFileSync(path.join(dir, `${m.name}.js`), `module.exports = require(${JSON.stringify(m.file)});\n`);
    }
    migrate(db, { dir });
    const insert = (/** @type {string} */ id, /** @type {string} */ kind, status = "done") => db.prepare(
      "INSERT INTO video_jobs (id, slug, video_id, kind, spec, timeout_ms, status, percent, created_at) VALUES (?, 'demo', 'v', ?, '{}', 1000, ?, 100, 1)").run(id, kind, status);
    insert("a", "render"); insert("b", "import");
    assert.throws(() => insert("c", "clips"), /CHECK/);
    assert.deepEqual(migrate(db).applied.filter((n) => n.startsWith("029")), ["029-video-jobs-kind-free"]);
    insert("c", "clips"); insert("d", "any-future-kind");
    assert.deepEqual(db.prepare("SELECT id, kind FROM video_jobs ORDER BY id").all().map((r) => `${r.id}:${r.kind}`), ["a:render", "b:import", "c:clips", "d:any-future-kind"]);
    assert.throws(() => insert("e", "clips", "paused"), /CHECK/, "the status CHECK stays");
    const idx = db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'video_jobs' AND name LIKE 'video_jobs_%' ORDER BY name").all();
    assert.deepEqual(idx.map((r) => r.name), ["video_jobs_status_idx", "video_jobs_video_idx"]);
    assert.equal(db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'video_jobs_old'").get(), undefined);
  } finally { db.close(); removeDir(dir); }
});
