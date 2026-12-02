// @ts-check
// EP-37.03 (server side): several destinations per clip, each with its own framing, one output per destination.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");

const probeModule = require("../ui/server/services/video-probe.service");
probeModule.probeVideo = async () => ({ probe: { durationMs: 600000, width: 1920, height: 1080, hasAudio: true }, warnings: [], file: "" });
const { prepareEdit } = require("../ui/server/services/video-render-request.service");
const { validateClips, saveClips, readClips } = require("../ui/server/services/video-clips.service");
const batch = require("../ui/server/services/video-batch.service");
const { runBatchJob, seam } = require("../ui/server/services/video-batch-job.service");
const { buildFilter } = require("../ui/server/services/video-compose-plan.service");
const { validateVideoEdit } = require("../ui/server/services/video-schema.service");

const LIMITS = { durationMs: 600000 };
const base = { id: "c1", origin: "manual", state: "accepted", startMs: 60000, endMs: 100000, target: "reels", title: "Helicóptero cai!" };
const doc = (/** @type {any} */ item, rev = 0) => ({ schema: "video-clips@1", source: "bruto/live.mp4", rev, items: [item] });
const refused = (/** @type {any} */ destinations, /** @type {RegExp} */ re) => assert.throws(() => validateClips(doc({ ...base, destinations }), LIMITS), re);

test("CP-02: a crop per destination is saved, read back and kept across saves", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness destinos "));
  try {
    const destinations = [{ target: "reels", cropX: 0.35 }, { target: "tiktok", cropX: 0.8 }, { target: "youtube" }];
    const saved = saveClips(dir, doc({ ...base, destinations }), LIMITS);
    assert.deepEqual(saved.items[0].destinations, destinations);
    assert.deepEqual(readClips(dir).items[0].destinations, destinations);
    assert.throws(() => saveClips(dir, doc({ ...base, destinations }, 0), LIMITS), /rev|lista mudou|stale/i, "the optimistic save still refuses an old rev");
    const again = saveClips(dir, doc({ ...base, destinations: [{ target: "reels", cropX: 0.5 }] }, 1), LIMITS);
    assert.equal(again.items[0].destinations?.[0].cropX, 0.5);
    assert.equal(again.rev, 2);
  } finally { removeDir(dir); }
});

test("CP-02: a bad list of destinations is refused", () => {
  refused([], /destinations/);
  refused("reels", /destinations/);
  refused([{ target: "reels" }, { target: "tiktok" }, { target: "shorts" }, { target: "youtube" }, { target: "reels" }], /1 a 4/);
  refused([{ target: "tiktok" }], /primeiro destino/);
  refused([{ target: "reels" }, { target: "reels" }], /duas vezes/);
  refused([{ target: "reels" }, { target: "orkut" }], /desconhecido/);
  refused([{ target: "reels", cropX: 1.2 }], /cropX/);
  refused([{ target: "reels", cropX: "0.5" }], /cropX/);
  refused([{ target: "reels", cropX: Number.NaN }], /cropX/);
  refused([{ target: "reels" }, { target: "youtube", cropX: 0.5 }], /vertical/);
  refused([{ target: "reels", zoom: 2 }], /campo desconhecido/);
});

test("CP-05: clips saved before this story load unchanged and give one output with the old folder name", () => {
  const loaded = validateClips(doc(base), LIMITS);
  assert.equal(Object.hasOwn(loaded.items[0], "destinations"), false);
  const units = batch.unitsOf(loaded.items[0]);
  assert.equal(units.length, 1);
  assert.deepEqual(units[0], { id: "c1", title: "Helicóptero cai!", target: "reels", startMs: 60000, endMs: 100000 });
  assert.equal(batch.folderFor(units[0]), "c1-helicoptero-cai");
});

test("CP-03: a clip with Reels and YouTube gives two outputs, each in its own format, the crop only on the vertical one", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness destinos "));
  try {
    fs.mkdirSync(path.join(dir, "trabalho"), { recursive: true });
    fs.mkdirSync(path.join(dir, "bruto"));
    fs.writeFileSync(path.join(dir, "bruto", "live.mp4"), "x");
    const destinations = [{ target: "reels", cropX: 0.35 }, { target: "youtube" }];
    saveClips(dir, doc({ ...base, destinations }), LIMITS);
    const plan = batch.planBatch(dir, 1);
    assert.deepEqual(plan.clips.map((c) => [c.id, c.target, c.cropX, c.parentId]), [["c1", "reels", 0.35, undefined], ["c1-youtube", "youtube", undefined, "c1"]]);
    batch.writeBatch(dir, batch.newBatch(plan.clips, { rev: 1, by: "ana", at: "2026-12-02T10:00:00.000Z", source: plan.source }));

    /** @type {any[]} */ const calls = [];
    seam.prepareEdit = /** @type {any} */ (async (/** @type {string} */ _d, /** @type {any} */ request) => ({ request }));
    seam.renderVideo = /** @type {any} */ (async (/** @type {string} */ d, /** @type {any} */ edit, /** @type {any} */ options) => {
      calls.push({ outputDir: options.outputDir, target: edit.request.target, cropX: edit.request.cropX, captions: edit.request.captions });
      fs.mkdirSync(path.join(d, ...options.outputDir.split("/")), { recursive: true });
      return { output: `${options.outputDir}/final.mp4`, durationMs: 40000 };
    });
    seam.checkAfterRender = /** @type {any} */ (async () => ({ status: "ok", report: null, sheet: null, problems: [] }));
    const summary = await runBatchJob({ id: "j1", spec: { dir, kind: "clips", request: plan } }, { signal: new AbortController().signal, onProgress: () => {} });
    assert.equal(summary.done, 2);
    assert.deepEqual(calls, [
      { outputDir: "saida/recortes/c1-helicoptero-cai", target: "reels", cropX: 0.35, captions: true },
      { outputDir: "saida/recortes/c1-youtube-helicoptero-cai", target: "youtube", cropX: undefined, captions: false },
    ]);
    const items = /** @type {any[]} */ (batch.readBatch(dir)?.items);
    assert.deepEqual(items.map((i) => [i.clipId, i.parentId, i.target, i.status]), [["c1", undefined, "reels", "done"], ["c1-youtube", "c1", "youtube", "done"]]);
  } finally { removeDir(dir); }
});

test("CP-02: the crop offset reaches the ffmpeg filter, the video-edit contract and the request", async () => {
  const spec = { segments: [{ from: 0, to: 30 }], sourceFrames: 100, fps: 30, size: { w: 1080, h: 1920 }, fit: /** @type {"cover"} */ ("cover"), hasAudio: false, captions: false, music: null, loudnorm: false };
  assert.match(buildFilter({ ...spec, cropX: 0.25 }).script, /crop=1080:1920:\(iw-ow\)\*0\.25:\(ih-oh\)\/2/);
  assert.match(buildFilter(spec).script, /crop=1080:1920,/, "without a crop the filter is the one it always was");
  const edit = { schema: "video-edit@1", fps: 30, size: { w: 1080, h: 1920 }, source: "bruto/live.mp4", fit: "cover", cropX: 0.4 };
  assert.equal(validateVideoEdit(edit, { maxDurationMs: 60000 }).ok, true);
  assert.equal(validateVideoEdit({ ...edit, cropX: 2 }, { maxDurationMs: 60000 }).ok, false);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness destinos "));
  try {
    const made = await prepareEdit(dir, { source: "bruto/live.mp4", captions: false, target: "reels", keep: [{ from: 1000, to: 5000 }], cropX: 0.6 });
    assert.equal(made.cropX, 0.6);
    await assert.rejects(prepareEdit(dir, { source: "bruto/live.mp4", captions: false, target: "reels", cropX: 3 }), /cropX/);
  } finally { removeDir(dir); }
});
