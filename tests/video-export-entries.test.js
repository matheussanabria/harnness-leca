// @ts-check
// The export controller hands the compiler's block entries to the sound plan, so the cue anchors of a video-scenes@2
// (focal-in, secondary-in:<n>) are placed when the export runs through the UI, not only the cues in milliseconds.
const test = require("node:test");
const assert = require("node:assert/strict");
const { createProjectFixture } = require("./helpers/project-fixture");
const { BENCHMARK_LINES, benchmarkScenes } = require("./helpers/benchmark-v2");
const { executeVideoTool } = require("../ui/server/services/video-scenes-tools.service");
const { approveFromReply, readScript } = require("../ui/server/services/video-script.service");
const { initPrototype } = require("../ui/server/services/prototype-storage.service");
const { buildMixPlan } = require("../ui/server/services/video-audio-mix-plan.service");
const { audioSourceOf } = require("../ui/server/controllers/motion-export.controller");

test("audioSourceOf passes the entries of a @2 video, so a focal-in cue is placed at the entry of the focal block", () => {
  const fixture = createProjectFixture();
  fixture.activate();
  try {
    const ctx = { projectDir: fixture.dir, protoId: "entries", author: "agent" };
    initPrototype(fixture.dir, "entries", "Entries");
    assert.equal(executeVideoTool("video_scenes_propose", { title: "Vídeo", lines: BENCHMARK_LINES }, ctx).ok, true);
    assert.equal(approveFromReply(fixture.dir, "entries", "aprovo"), true);
    const doc = benchmarkScenes(readScript(fixture.dir, "entries").hash);
    doc.scenes[0].sfx = [{ name: "pop", at: "focal-in" }, { name: "click", at: 400 }];
    const written = executeVideoTool("video_scenes_write", { doc }, ctx);
    assert.equal(written.ok, true, written.error);

    const source = /** @type {any} */ (audioSourceOf(fixture.dir, "entries", "video"));
    assert.ok(Array.isArray(source.entries) && source.entries.length === doc.scenes.length, "entries of every scene");
    const plan = buildMixPlan({ doc: source.scenes, voice: source.voice, entries: source.entries });
    assert.deepEqual(plan.warnings, []);
    const pop = plan.clips.find((c) => c.cue === "pop");
    const click = plan.clips.find((c) => c.cue === "click");
    assert.ok(pop && pop.startMs > 0, `focal-in resolved to ${pop && pop.startMs} ms`);
    assert.equal(click && click.startMs, 400);
  } finally {
    fixture.cleanup();
  }
});

test("audioSourceOf of a @1 video has no entries and the cues in ms still work", () => {
  const fixture = createProjectFixture();
  fixture.activate();
  try {
    const { FIRST_VIDEO, FIRST_VIDEO_LINES } = require("./helpers/first-video");
    const { proposeScript, approveScript } = require("../ui/server/services/video-script.service");
    const { saveVideoScenes } = require("../ui/server/services/video-scenes-store.service");
    initPrototype(fixture.dir, "v1", "V1");
    proposeScript(fixture.dir, "v1", FIRST_VIDEO.title, FIRST_VIDEO_LINES);
    approveScript(fixture.dir, "v1", { by: "teste" });
    saveVideoScenes(fixture.dir, "v1", FIRST_VIDEO, { rev: null });
    assert.equal(/** @type {any} */ (audioSourceOf(fixture.dir, "v1", "video")).entries, undefined);
  } finally {
    fixture.cleanup();
  }
});

test("a scene without dur gets its reading time in the mix scenes, and the lint spec lists the scenes with start and duration", () => {
  const fixture = createProjectFixture();
  fixture.activate();
  try {
    const { lintSpecOf } = require("../ui/server/controllers/motion-export.controller");
    const ctx = { projectDir: fixture.dir, protoId: "nodur", author: "agent" };
    initPrototype(fixture.dir, "nodur", "Nodur");
    executeVideoTool("video_scenes_propose", { title: "Vídeo", lines: BENCHMARK_LINES }, ctx);
    approveFromReply(fixture.dir, "nodur", "aprovo");
    const doc = benchmarkScenes(readScript(fixture.dir, "nodur").hash);
    delete doc.scenes[4].dur; // 8 words: 3600 ms of reading time
    assert.equal(executeVideoTool("video_scenes_write", { doc }, ctx).ok, true);
    const source = /** @type {any} */ (audioSourceOf(fixture.dir, "nodur", "video"));
    assert.deepEqual(source.scenes.scenes.map((/** @type {any} */ s) => s.dur), [3500, 3000, 5500, 4500, 3600]);
    const spec = /** @type {any} */ (lintSpecOf(fixture.dir, "nodur", "video", { size: { w: 1080, h: 1920 } }));
    assert.deepEqual(spec.scenes.map((/** @type {any} */ s) => [s.id, s.start, s.dur]), [["abertura", 0, 3500], ["pedido", 3500, 3000], ["roteiro", 6500, 5500], ["aprovacao", 12000, 4500], ["chamada", 16500, 3600]]);
    assert.equal(lintSpecOf(fixture.dir, "nodur", "home", { size: { w: 1080, h: 1920 } }), undefined);
  } finally {
    fixture.cleanup();
  }
});
