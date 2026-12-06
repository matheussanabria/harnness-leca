// @ts-check
// EP-30.04: the store keeps the source, the compiled screen and the timeline together (Atelier prototype).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createProjectFixture } = require("./helpers/project-fixture");
const { saveVideoScenes, readVideoScenes, VideoScenesError } = require("../ui/server/services/video-scenes-store.service");
const { readMotion } = require("../ui/server/services/motion-store.service");
const { sampleScenes } = require("./helpers/video-scenes-sample");

const fixture = createProjectFixture();
fixture.activate();
test.after(() => fixture.cleanup());

const protoDir = (/** @type {string} */ id) => path.join(fixture.dir, "design", "prototypes", id);
const read = (/** @type {string} */ id, /** @type {string} */ rel) => fs.readFileSync(path.join(protoDir(id), rel), "utf8");

test("a new video becomes a prototype with only its own screen, the source and the timeline", () => {
  const out = saveVideoScenes(fixture.dir, "video-a", sampleScenes(), { rev: null });
  assert.ok(out.rev && out.version >= 2);
  const proto = JSON.parse(read("video-a", "proto.json"));
  assert.deepEqual(proto.screens.map((/** @type {any} */ s) => s.id), ["video"]);
  assert.equal(proto.activeScreen, "video");
  assert.equal(fs.existsSync(path.join(protoDir("video-a"), "screens", "home.html")), false);
  assert.ok(read("video-a", "screens/video.html").includes('data-pid="sc1"'), "pids survive the sanitizer");
  const motion = readMotion(fixture.dir, "video-a", "video");
  assert.equal(/** @type {any} */ (motion.doc).duration, 26000);
  assert.deepEqual(motion.warnings, [], "no orphan track after the sanitizer");
  assert.deepEqual(readVideoScenes(fixture.dir, "video-a")?.doc, sampleScenes());
});

test("CP-20: editing a text recompiles only the screen, the timeline and the source, and adds a history version", () => {
  const first = saveVideoScenes(fixture.dir, "video-b", sampleScenes(), { rev: null });
  const before = { html: read("video-b", "screens/video.html"), motion: read("video-b", "screens/video.motion.json") };
  const edited = sampleScenes();
  /** @type {any} */ (edited).scenes[0].blocks[0].props.text = "um video por semana pra voce postar";
  const second = saveVideoScenes(fixture.dir, "video-b", edited, { rev: first.rev });
  assert.ok(second.version > first.version, "a version snapshot is added");
  assert.notEqual(read("video-b", "screens/video.html"), before.html);
  assert.ok(read("video-b", "screens/video.html").includes("semana"));
  assert.equal(/** @type {any} */ (readVideoScenes(fixture.dir, "video-b")).doc.scenes[0].blocks[0].props.text, "um video por semana pra voce postar");
  assert.equal(JSON.parse(read("video-b", "screens/video.motion.json")).duration, JSON.parse(before.motion).duration);
  const proto = JSON.parse(read("video-b", "proto.json"));
  assert.deepEqual(proto.screens.map((/** @type {any} */ s) => s.id), ["video"]);
});

test("a stale rev is refused with 409 and nothing changes", () => {
  const first = saveVideoScenes(fixture.dir, "video-c", sampleScenes(), { rev: null });
  const edited = sampleScenes({ title: "Outro titulo" });
  assert.throws(() => saveVideoScenes(fixture.dir, "video-c", edited, { rev: "000000000000" }), (e) => e instanceof VideoScenesError && e.status === 409);
  assert.throws(() => saveVideoScenes(fixture.dir, "video-c", edited, { rev: null }), (e) => e instanceof VideoScenesError && e.status === 409);
  assert.equal(readVideoScenes(fixture.dir, "video-c")?.rev, first.rev);
});

test("an invalid document is refused with 422 and the errors, and leaves no prototype behind", () => {
  const bad = sampleScenes();
  /** @type {any} */ (bad).scenes[0].blocks = [{ type: "confetti", props: {} }];
  assert.throws(() => saveVideoScenes(fixture.dir, "video-d", bad, { rev: null }), (e) => e instanceof VideoScenesError && e.status === 422 && e.details.errors[0].path === "scenes[0].blocks[0].type");
  assert.equal(fs.existsSync(protoDir("video-d")), false);
  assert.equal(readVideoScenes(fixture.dir, "video-d"), null);
});

test("ids are checked: a path-like prototype id is refused", () => {
  assert.throws(() => saveVideoScenes(fixture.dir, "../x", sampleScenes(), { rev: null }), (e) => e instanceof VideoScenesError && e.status === 400);
});
