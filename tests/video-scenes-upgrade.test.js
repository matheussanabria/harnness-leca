// @ts-check
// EP-30.17 (F3a, CP-01): video-scenes@1 is read as @2 by a pure adapter with "legacy" recipes, and the first video
// compiled by the new path gives the same motion@1 bytes (and the same screen) as the @1 compiler.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { FIRST_VIDEO, FIRST_VIDEO_LINES } = require("./helpers/first-video");
const { sampleScenes } = require("./helpers/video-scenes-sample");
const { createProjectFixture } = require("./helpers/project-fixture");
const { compileScenes } = require("../ui/server/services/video-scenes-compile.service");
const { compileScenesV2 } = require("../ui/server/services/video-scenes-compile-v2.service");
const { upgradeScenes } = require("../ui/server/services/video-scenes-upgrade.service");
const { validateScenesV2 } = require("../ui/server/services/video-scenes-schema-v2.service");
const { initPrototype } = require("../ui/server/services/prototype-storage.service");
const { proposeScript, approveScript, readScript } = require("../ui/server/services/video-script.service");
const { saveVideoScenes, readVideoScenes, readVideoScenesV2, SOURCE } = require("../ui/server/services/video-scenes-store.service");

const SCRIPT = { schema: "video-script@1", hash: "0123456789ab", lines: FIRST_VIDEO_LINES };
const bytes = (/** @type {any} */ m) => JSON.stringify(m, null, 2) + "\n";

test("CP-01: the first video @1 compiled through the @2 path gives byte-identical motion@1 and html", () => {
  const before = JSON.stringify(FIRST_VIDEO);
  const old = compileScenes(FIRST_VIDEO);
  assert.equal(old.ok, true);
  const up = upgradeScenes(FIRST_VIDEO, SCRIPT);
  assert.equal(JSON.stringify(FIRST_VIDEO), before, "the adapter never touches the @1 document");
  const fresh = compileScenesV2(up, { script: SCRIPT });
  assert.equal(fresh.ok, true, JSON.stringify(fresh.errors));
  assert.equal(bytes(fresh.motion), bytes(old.motion));
  assert.equal(fresh.html, old.html);
  assert.equal(/** @type {any} */ (fresh.stats).tracks, /** @type {any} */ (old.stats).tracks);
});

test("the six-scene sample also compiles byte for byte through the adapter", () => {
  const doc = sampleScenes();
  const old = compileScenes(doc);
  const fresh = compileScenesV2(upgradeScenes(doc, SCRIPT));
  assert.equal(fresh.ok, true, JSON.stringify(fresh.errors));
  assert.equal(bytes(fresh.motion), bytes(old.motion));
});

test("upgraded scenes: legacy layout and recipe, intent null, the @1 focal block, caption bound to screen 0", () => {
  const up = upgradeScenes(FIRST_VIDEO, SCRIPT);
  assert.equal(up.schema, "video-scenes@2");
  assert.equal(up.script_hash, SCRIPT.hash);
  const chamada = up.scenes[7];
  assert.equal(chamada.intent, null);
  assert.equal(chamada.layout, "legacy-bands");
  assert.deepEqual(chamada.motion, { primary: "legacy" });
  assert.deepEqual(chamada.blocks.map((/** @type {any} */ b) => b.role), ["secondary", "focal"], "cta-comment carries the scene, as in the @1 compiler");
  assert.equal(up.scenes[0].blocks[0].screen, 0);
  assert.equal(up.scenes[0].blocks[0].slot, "center");
  assert.equal(up.scenes[2].blocks[0].slot, "top");
  assert.equal(validateScenesV2(up).ok, true);
  assert.equal(upgradeScenes(up, SCRIPT), up, "a @2 document is returned as is");
});

test("a legacy scene with a bad @1 prop is reported with the @2 path", () => {
  const up = upgradeScenes(FIRST_VIDEO, SCRIPT);
  up.scenes[3].dur = 50;
  const out = validateScenesV2(up);
  assert.equal(out.ok, false);
  assert.ok(out.errors.some((e) => e.path === "scenes[3].dur"), JSON.stringify(out.errors));
});

test("store: an @1 source stays @1 on disk and is read as @2 in memory", () => {
  const fixture = createProjectFixture();
  try {
    initPrototype(fixture.dir, "v1", "V1");
    proposeScript(fixture.dir, "v1", FIRST_VIDEO.title, FIRST_VIDEO_LINES);
    approveScript(fixture.dir, "v1", { by: "teste" });
    saveVideoScenes(fixture.dir, "v1", FIRST_VIDEO, { rev: null });
    const file = path.join(fixture.dir, "design", "prototypes", "v1", SOURCE);
    const text = fs.readFileSync(file, "utf8");
    const v2 = /** @type {any} */ (readVideoScenesV2(fixture.dir, "v1"));
    assert.equal(v2.doc.schema, "video-scenes@2");
    assert.equal(v2.doc.script_hash, readScript(fixture.dir, "v1").hash);
    assert.equal(fs.readFileSync(file, "utf8"), text, "reading never rewrites the @1 file");
    assert.equal(/** @type {any} */ (readVideoScenes(fixture.dir, "v1")).doc.schema, "video-scenes@1");
  } finally { fixture.cleanup(); }
});
