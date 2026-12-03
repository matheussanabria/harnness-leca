// @ts-check
// EP-30.18 fix: a stored video-scenes@2 that no longer compiles must stop the export. Before, lintSpecOf returned nothing
// and the export ran without the DOM lint (it failed open). A @1 video and other screens are exported as before.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createProjectFixture } = require("./helpers/project-fixture");
const { BENCHMARK_LINES, benchmarkScenes } = require("./helpers/benchmark-v2");
const { executeVideoTool } = require("../ui/server/services/video-scenes-tools.service");
const { approveFromReply, readScript } = require("../ui/server/services/video-script.service");
const { initPrototype, getPrototypesBaseDir } = require("../ui/server/services/prototype-storage.service");
const { lintSpecOf } = require("../ui/server/controllers/motion-export.controller");

const SIZE = { size: { w: 1080, h: 1920 } };

test("lintSpecOf refuses a stored @2 document that no longer compiles, and still lints it while it compiles", () => {
  const fixture = createProjectFixture();
  fixture.activate();
  try {
    const ctx = { projectDir: fixture.dir, protoId: "failclosed", author: "agent" };
    initPrototype(fixture.dir, "failclosed", "Fail closed");
    assert.equal(executeVideoTool("video_scenes_propose", { title: "Video", lines: BENCHMARK_LINES }, ctx).ok, true);
    assert.equal(approveFromReply(fixture.dir, "failclosed", "aprovo"), true);
    const doc = benchmarkScenes(readScript(fixture.dir, "failclosed").hash);
    assert.equal(executeVideoTool("video_scenes_write", { doc }, ctx).ok, true);
    assert.equal(/** @type {any} */ (lintSpecOf(fixture.dir, "failclosed", "video", SIZE)).scenes.length, doc.scenes.length);

    const file = path.join(getPrototypesBaseDir(fixture.dir), "failclosed", "data", "video-scenes.json");
    const stored = JSON.parse(fs.readFileSync(file, "utf8"));
    stored.script_hash = "0".repeat(stored.script_hash.length); // the script the scenes were written for is gone
    fs.writeFileSync(file, JSON.stringify(stored), "utf8");
    assert.throws(() => lintSpecOf(fixture.dir, "failclosed", "video", SIZE), (/** @type {any} */ err) => err.status === 422 && err.code === "scenes_not_compilable");
    assert.equal(lintSpecOf(fixture.dir, "failclosed", "home", SIZE), undefined, "another screen is exported as before");
  } finally {
    fixture.cleanup();
  }
});

test("lintSpecOf of a @1 video is unaffected: no lint, no error", () => {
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
    assert.equal(lintSpecOf(fixture.dir, "v1", "video", SIZE), undefined);
  } finally {
    fixture.cleanup();
  }
});
