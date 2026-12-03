// @ts-check
"use strict";
/**
 * F3b demo (EP-30.17): renders the 20 s benchmark written by the agent tools (video-scenes@2), runs the DOM lint (L8 to L13)
 * on the rendered page and saves the report and one PNG per scene at its moment of rest.
 *
 *   node tools/video-spike/f3b-lint.js <outDir>      lint.json and the PNGs in outDir (no MP4)
 */
const fs = require("fs");
const path = require("path");
const { createProjectFixture } = require("../../tests/helpers/project-fixture");
const { BENCHMARK_LINES, benchmarkScenes } = require("../../tests/helpers/benchmark-v2");

const PROTO = "benchmark-f3b";
/** Most expressive instant of each scene (ms), the same as the prototype and F3a PNGs. */
const SHOTS = [["01-gancho", 2450], ["02-pedido", 5900], ["03-roteiro", 10500], ["04-aprovacao", 14900], ["05-chamada", 19400]];

async function main() {
  const out = path.resolve(process.argv[2] || ".");
  fs.mkdirSync(out, { recursive: true });
  const fixture = createProjectFixture();
  fixture.activate();
  const { executeAtelierTool } = require("../../ui/server/services/atelier-tools.service");
  const { initPrototype } = require("../../ui/server/services/prototype-storage.service");
  const { approveFromReply, readScript } = require("../../ui/server/services/video-script.service");
  const { openScreen } = require("../../ui/server/services/motion-export-capture.service");
  const { lintRenderedVideo, collectVideoDom } = require("../../ui/server/services/video-lint-dom-collect.service");
  const { launchBrowser } = require("../atelier-pilot/lib/browser");
  const server = require("../../ui/server").createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
  const port = /** @type {any} */ (server.address()).port;
  const run = (/** @type {string} */ name, /** @type {any} */ args) => executeAtelierTool(name, args, { projectDir: fixture.dir, protoId: PROTO, author: "agent" });
  try {
    initPrototype(fixture.dir, PROTO, "Benchmark F3b");
    const asked = await run("video_scenes_propose", { title: "Vídeo de 20 segundos com o Harness", lines: BENCHMARK_LINES });
    if (!asked.ok) throw new Error(asked.error);
    if (!approveFromReply(fixture.dir, PROTO, "aprovo")) throw new Error("the script was not approved");
    const doc = benchmarkScenes(readScript(fixture.dir, PROTO).hash);
    const written = await run("video_scenes_write", { doc });
    if (!written.ok) throw new Error(written.error);
    const stored = fs.readFileSync(path.join(fixture.dir, "design", "prototypes", PROTO, "screens", "video.motion.json"), "utf8");
    const motion = JSON.parse(stored);
    fs.writeFileSync(path.join(out, "benchmark.scenes.json"), JSON.stringify(doc, null, 2) + "\n");
    fs.writeFileSync(path.join(out, "benchmark.motion.json"), stored);
    const { browser } = await launchBrowser();
    try {
      const screen = await openScreen(browser, { url: `http://127.0.0.1:${port}/api/project/${fixture.slug}/design/prototypes/${PROTO}/render/video`, width: 1080, height: 1920, scale: 1 });
      let start = 0;
      const scenes = doc.scenes.map((/** @type {any} */ s) => { const x = { id: s.id, start, dur: s.dur }; start += s.dur; return x; });
      if (process.env.F3B_DUMP) fs.writeFileSync(path.join(out, "samples.json"), JSON.stringify(await collectVideoDom(screen, { scenes, size: motion.size })));
      const began = Date.now();
      const report = await lintRenderedVideo(screen, { scenes, size: motion.size });
      const stats = { lintMs: Date.now() - began, tracks: motion.tracks.length, keys: motion.tracks.reduce((/** @type {number} */ n, /** @type {any} */ t) => n + t.keys.length, 0), storedBytes: Buffer.byteLength(stored), duration: motion.duration, compileWarnings: /** @type {any} */ (written.result).warnings || [] };
      fs.writeFileSync(path.join(out, "lint.json"), JSON.stringify({ ...stats, ...report }, null, 2) + "\n");
      console.log(JSON.stringify({ ...stats, errors: report.errors.length, warnings: report.warnings.length }));
      await screen.close();
      const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
      await page.goto(`http://127.0.0.1:${port}/api/project/${fixture.slug}/design/prototypes/${PROTO}/render/video`, { waitUntil: "load" });
      await page.evaluate(() => /** @type {any} */ (window).__harnessMotion.ready);
      for (const [name, ms] of SHOTS) {
        await page.evaluate((t) => /** @type {any} */ (window).__harnessMotion.seek(t), ms);
        fs.writeFileSync(path.join(out, `${name}.png`), await page.screenshot({ type: "png", animations: "allow" }));
      }
    } finally { await browser.close(); }
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(() => resolve(undefined)));
    fixture.cleanup();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
