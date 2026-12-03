// @ts-check
// EP-30.17 F3b: the 20 s benchmark, written through the agent tools, passes the DOM lint with no error; the one thing
// the lint finds on it (big dark "2 min" on terracotta, about 2.2:1) is reported as a warning, not hidden.
const test = require("node:test");
const assert = require("node:assert/strict");
const { createProjectFixture } = require("./helpers/project-fixture");
const { BENCHMARK_LINES, benchmarkScenes } = require("./helpers/benchmark-v2");

const fixture = createProjectFixture();
fixture.activate();
/** @type {import("node:http").Server} */ let server;
test.after(async () => {
  server?.closeAllConnections?.();
  if (server) await new Promise((resolve) => server.close(() => resolve(undefined)));
  fixture.cleanup();
});

test("the benchmark has no DOM lint error; display contrast is a warning on the counter", async (t) => {
  const { launchBrowser } = require("../tools/atelier-pilot/lib/browser");
  /** @type {any} */ let probe;
  try { probe = await launchBrowser(); await probe.browser.close(); } catch { return t.skip("no Chrome or Edge available"); }
  const { executeAtelierTool } = require("../ui/server/services/atelier-tools.service");
  const { initPrototype } = require("../ui/server/services/prototype-storage.service");
  const { approveFromReply, readScript } = require("../ui/server/services/video-script.service");
  const { openScreen } = require("../ui/server/services/motion-export-capture.service");
  const { lintRenderedVideo } = require("../ui/server/services/video-lint-dom-collect.service");
  server = require("../ui/server").createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
  const port = /** @type {any} */ (server.address()).port;
  const ctx = { projectDir: fixture.dir, protoId: "bench", author: "agent" };
  initPrototype(fixture.dir, "bench", "Bench");
  assert.equal((await executeAtelierTool("video_scenes_propose", { title: "Vídeo de 20 segundos", lines: BENCHMARK_LINES }, ctx)).ok, true);
  approveFromReply(fixture.dir, "bench", "aprovo");
  const doc = benchmarkScenes(/** @type {any} */ (readScript(fixture.dir, "bench")).hash);
  const written = /** @type {any} */ (await executeAtelierTool("video_scenes_write", { doc }, ctx));
  assert.equal(written.ok, true, written.error);
  const { browser } = await launchBrowser();
  try {
    const screen = await openScreen(browser, { url: `http://127.0.0.1:${port}/api/project/${fixture.slug}/design/prototypes/bench/render/video`, width: 1080, height: 1920, scale: 1 });
    let start = 0;
    const scenes = doc.scenes.map((/** @type {any} */ s) => { const x = { id: s.id, start, dur: s.dur }; start += s.dur; return x; });
    const report = await lintRenderedVideo(screen, { scenes, size: { w: 1080, h: 1920 } });
    assert.deepEqual(report.errors, []);
    assert.ok(report.warnings.some((w) => w.code === "contrast_display_low" && w.path === "scenes[2].blocks[1]"), JSON.stringify(report.warnings));
    const again = await lintRenderedVideo(screen, { scenes, size: { w: 1080, h: 1920 } });
    assert.equal(JSON.stringify(again), JSON.stringify(report), "same page, same report");
    await screen.close();
  } finally { await browser.close(); }
});
